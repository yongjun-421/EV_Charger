const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, mocks = {}, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, {
    module, exports: module.exports, setTimeout, clearTimeout, Date, AbortController, ...extra,
    require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; },
  });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts');
const guidance = load('src/models/NavigationGuidance.ts', { './RouteProgress': progress });
const path = [
  { latitude: 3, longitude: 101 },
  { latitude: 3.001, longitude: 101 },
  { latitude: 3.002, longitude: 101 },
];
const flush = () => new Promise(resolve => setImmediate(resolve));

function guidanceLeg(a, b, name, seconds) {
  const distance = progress.distanceMetres(a, b);
  const middle = { latitude: (a.latitude + b.latitude) / 2, longitude: (a.longitude + b.longitude) / 2 };
  const step = (point, type, distance_m, duration_s) => ({ ...point, type, distance_m, duration_s,
    modifier: type === 'turn' ? 'left' : '', name: type === 'turn' ? name : '', exit: null });
  return { distance_m: distance, duration_s: seconds, steps: [
    step(a, 'depart', distance / 2, seconds / 2), step(middle, 'turn', distance / 2, seconds / 2), step(b, 'arrive', 0, 0),
  ] };
}
function combineGuidance(legs) {
  return { legs, distance_m: legs.reduce((sum, l) => sum + l.distance_m, 0), duration_s: legs.reduce((sum, l) => sum + l.duration_s, 0) };
}

test('navigation advances turn instructions and time to the charger, then to the final destination', async () => {
  const h = harness();
  h.route.guidance = combineGuidance([guidanceLeg(path[0], path[1], 'First Road', 60), guidanceLeg(path[1], path[2], 'Second Road', 120)]);
  h.route.durationSeconds = 180;
  try {
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[0]);
    assert.match(h.render().upcomingTurn.instruction, /First Road/);
    assert.ok(Math.abs(h.render().remainingSeconds - 60) < 0.1);
    h.fix(0, { latitude: 3.0003, longitude: 101 });
    assert.ok(h.render().remainingSeconds < 60);
    h.fix(0, path[1]);
    assert.equal(h.render().remainingSeconds, 0);
    assert.equal(h.render().upcomingTurn, null);
    h.render().continueAfterCharging();
    assert.match(h.render().upcomingTurn.instruction, /Second Road/);
    assert.ok(Math.abs(h.render().remainingSeconds - 120) < 0.1);
  } finally { h.close(); }
});

test('rerouting replaces turns and time together and never displays the old instruction off route', async () => {
  let finish;
  const h = harness(true, true, () => new Promise(resolve => { finish = resolve; }));
  h.route.charger = null;
  h.route.guidance = combineGuidance([guidanceLeg(path[0], path[2], 'Old Road', 180)]);
  h.route.durationSeconds = 180;
  try {
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[0]);
    assert.match(h.render().upcomingTurn.instruction, /Old Road/);
    h.fix(0, wrongTurn); h.render();
    assert.equal(h.render().upcomingTurn, null);
    assert.equal(h.render().remainingSeconds, null);
    const newPath = [wrongTurn, path[2]];
    finish({ path: newPath, guidance: combineGuidance([guidanceLeg(wrongTurn, path[2], 'New Road', 300)]), durationSeconds: 300 });
    await flush();
    assert.match(h.render().upcomingTurn.instruction, /New Road/);
    assert.equal(h.render().remainingSeconds, 300);
  } finally { h.close(); }
});

test('route progress measures remaining road geometry and distance away from the route', () => {
  const start = progress.routeProgress(path, path[0]);
  const middle = progress.routeProgress(path, path[1]);
  assert.ok(start.remaining > 220 && start.remaining < 225);
  assert.ok(middle.remaining > 110 && middle.remaining < 113);
  assert.equal(middle.offRoute, 0);
  assert.equal(progress.routeProgress(path, path[2]).remaining, 0);
  assert.ok(progress.routeProgress(path, { latitude: 3.001, longitude: 101.01 }).offRoute > 1000);
  assert.equal(progress.routeProgress([], path[0]), null);
});

test('remaining geometry starts at the projected road position and preserves every upcoming bend', () => {
  const bentPath = [...path, { latitude: 3.002, longitude: 101.001 }];
  const original = JSON.stringify(bentPath);
  const position = { latitude: 3.0015, longitude: 101.00001 };
  const result = progress.routeProgress(bentPath, position);
  assert.ok(Math.abs(result.remainingPath[0].latitude - position.latitude) < 1e-8);
  assert.equal(result.remainingPath[0].longitude, 101, 'line stays on the road instead of drawing from an off-road GPS dot');
  assert.equal(result.remainingPath.length, 3);
  assert.equal(result.remainingPath[1], bentPath[2]);
  assert.equal(result.remainingPath[2], bentPath[3]);
  assert.equal(JSON.stringify(bentPath), original, 'saved preview geometry is not modified');
  assert.equal(progress.routeProgress(bentPath, bentPath[3]).remainingPath.length, 1);
});

function harness(granted = true, promptGranted = granted, reroute, browse = false) {
  const slots = [], effects = [], watchers = [], cameras = [], reroutes = [];
  let cursor, effectCursor, focused = true, appState;
  let permissionRequests = 0, permissionReads = 0, positionRequests = 0, permissionPrompt, previewFix;
  const map = { current: { animateCamera: value => cameras.push(value) } };
  const route = { path, destination: path[2], charger: path[1] };
  let currentRoute = route, following = true;
  let now = Date.now();
  let timerId = 0;
  const timers = new Map();
  const schedule = (callback, delay) => { const id = ++timerId; timers.set(id, { callback, due: now + delay }); return id; };
  const location = (point, extra = {}) => ({ timestamp: now, coords: { ...point, accuracy: 5, heading: 90 }, ...extra });
  let currentPosition = () => location(path[0]);
  const appLifecycle = {
    currentState: 'active',
    addEventListener: (_event, callback) => { appState = callback; return { remove() {} }; },
  };
  class Clock extends Date { static now() { return now; } }
  const feature = load('src/viewModels/useInAppNavigation.ts', {
    react: {
      useState(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = initial;
        return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
      },
      useRef(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = { current: initial };
        return slots[index];
      },
      useEffect(fn, deps) {
        const index = effectCursor++, previous = effects[index];
        if (!previous || deps.some((dep, i) => dep !== previous.deps[i])) {
          previous?.cleanup?.();
          effects[index] = { deps, cleanup: fn() };
        }
      },
    },
    'react-native': { AppState: appLifecycle },
    '@react-navigation/native': { useIsFocused: () => focused },
    'expo-location': {
      Accuracy: { High: 4 },
      getForegroundPermissionsAsync: async () => { permissionReads++; return { granted }; },
      requestForegroundPermissionsAsync: async () => {
        permissionRequests++;
        await permissionPrompt?.();
        granted = promptGranted;
        return { granted };
      },
      getCurrentPositionAsync: async () => { positionRequests++; return currentPosition(); },
      watchPositionAsync: async (options, callback, error) => {
        assert.equal(options.mayShowUserSettingsDialog, false, 'resuming cannot launch another Android settings activity');
        const watcher = { callback, error, removed: false };
        watchers.push(watcher);
        return { remove: () => { watcher.removed = true; } };
      },
    },
    '../models/RouteProgress': progress,
    '../models/NavigationHeading': load('src/models/NavigationHeading.ts', { './RouteProgress': progress }),
    './useNavigationHeading': { useNavigationHeading: (fix, enabled) => ({
      heading: enabled && fix?.heading >= 0 ? fix.heading : null, moving: true,
    }) },
    '../models/NavigationGuidance': guidance,
    '../services/ReroutingService': { requestNavigationRoute: (...args) => {
      reroutes.push(args);
      return Promise.resolve(reroute ? reroute(...args) : Promise.reject(Error('No route fixture')))
        .then(result => Array.isArray(result) ? { path: result, guidance: null, durationSeconds: 120 } : result);
    } },
  }, { Date: Clock, setTimeout: schedule, clearTimeout: id => timers.delete(id) });
  return {
    watchers, cameras, reroutes, route,
    get permissionRequests() { return permissionRequests; },
    get permissionReads() { return permissionReads; },
    get positionRequests() { return positionRequests; },
    onPermissionPrompt(callback) { permissionPrompt = callback; },
    render() { cursor = effectCursor = 0; return feature.useInAppNavigation(currentRoute, map, previewFix, browse, following); },
    preview(value) { previewFix = value; },
    noRoute() { currentRoute = null; },
    follow(value) { following = value; },
    permission(value) { granted = value; },
    background() { appLifecycle.currentState = 'background'; appState('background'); },
    foreground() { appLifecycle.currentState = 'active'; appState('active'); },
    blur() { focused = false; },
    advance(milliseconds) {
      now += milliseconds;
      const due = [...timers.entries()].filter(([, timer]) => timer.due <= now).sort((a, b) => a[1].due - b[1].due);
      for (const [id, timer] of due) if (timers.delete(id)) timer.callback();
    },
    position(point, extra = {}) { currentPosition = () => location(point, extra); },
    onCurrentPosition(callback) { currentPosition = callback; },
    location,
    close() { effects.forEach(effect => effect?.cleanup?.()); },
    fix(index, point, extra = {}) {
      watchers[index].callback(location(point, extra));
    },
  };
}

test('a nearby-charger arrival map starts at Destination reached and rechecks GPS before charging', async () => {
  const h = harness();
  h.route.arrivalOnly = true;
  h.route.path = [];
  h.route.charger = null;
  h.position(path[2]);
  try {
    h.render();
    assert.equal(h.render().active, true);
    assert.equal(h.render().arrived, true);
    await flush();
    h.fix(0, path[2]);
    assert.equal(h.render().canContinueCharging, true);
    assert.equal(h.reroutes.length, 0, 'being at the charger must not request a driving loop');
    assert.equal(await h.render().confirmChargingArrival(), path[2]);
    h.position(path[0]);
    assert.equal(await h.render().confirmChargingArrival(), null, 'leaving blocks a stale Continue tap');
    assert.equal(h.render().arrived, false);
    assert.equal(h.render().canContinueCharging, false);
    assert.equal(h.render().offRoute, true, 'leaving an arrival-only map can obtain real directions');
    h.render().stop(); h.render();
    assert.equal(h.render().active, false);
    await h.render().start(); h.render(); await flush();
    h.fix(h.watchers.length - 1, path[2]);
    assert.equal(h.render().arrived, true, 'Check arrival works after Back to route preview without a road path');
  } finally { h.close(); }
});

test('a selected charger destination permits arrival within 100 m and rejects leaving that radius', async () => {
  const h = harness();
  h.route.charger = null; h.route.arrivalRadiusMetres = 100;
  const offset = metres => ({ latitude: path[2].latitude - metres / 6371000 * 180 / Math.PI, longitude: path[2].longitude });
  try {
    h.position(offset(80)); h.render(); await h.render().start(); h.render(); await flush();
    h.fix(0, offset(80)); assert.equal(h.render().arrived, true);
    assert.equal(await h.render().confirmChargingArrival(), path[2]);
    h.position(offset(101));
    assert.equal(await h.render().confirmChargingArrival(), null);
    assert.equal(h.render().canContinueCharging, false);
  } finally { h.close(); }
});

test('Trip Planner uses the charger radius for its charging stop and the destination radius after continuing', async () => {
  const h = harness();
  h.route.chargerArrivalRadiusMetres = 100; h.route.arrivalRadiusMetres = 40;
  const offset = (point, metres) => ({ latitude: point.latitude - metres / 6371000 * 180 / Math.PI, longitude: point.longitude });
  try {
    h.position(offset(path[1], 80)); h.render(); await h.render().start(); h.render(); await flush();
    h.fix(0, offset(path[1], 80)); assert.equal(h.render().atCharger, true);
    assert.equal(await h.render().confirmChargingArrival(), path[1]);
    h.render().continueAfterCharging(); h.render();
    h.fix(0, offset(path[2], 80)); assert.equal(h.render().arrived, false);
    h.fix(0, offset(path[2], 30)); assert.equal(h.render().arrived, true);
  } finally { h.close(); }
});

test('Start follows GPS, pauses at the charger, and keeps arrival current until navigation stops', async () => {
  const h = harness();
  try {
    h.render().onMapReady();
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[1]);
    let state = h.render();
    assert.equal(state.atCharger, true);
    assert.equal(state.arrived, false);
    assert.equal(h.cameras.at(-1).center.latitude, path[1].latitude);
    state.continueAfterCharging(); h.render();
    h.fix(0, path[2]);
    state = h.render();
    assert.equal(state.arrived, true);
    assert.equal(state.passedCharger, true);
    assert.equal(h.watchers[0].removed, false, 'arrival must keep receiving departure updates');
    state.stop(); h.render();
    assert.equal(h.watchers[0].removed, true);
  } finally { h.close(); }
});

test('navigation rejects old fixes and releases GPS in the background or after leaving the screen', async () => {
  const h = harness();
  try {
    h.render().onMapReady();
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[2], { timestamp: Date.now() - 60000 });
    assert.equal(h.render().fix, null);
    h.background(); h.render();
    assert.equal(h.watchers[0].removed, true);
    h.fix(0, path[1]);
    assert.equal(h.render().fix, null);
    h.foreground(); h.render(); await flush();
    h.fix(1, { latitude: 3, longitude: 101.01 });
    assert.equal(h.render().offRoute, true);
    h.blur(); h.render();
    assert.equal(h.watchers[1].removed, true);
  } finally { h.close(); }
});

test('denied location access leaves navigation stopped with an actionable message', async () => {
  const h = harness(false);
  try {
    h.render().onMapReady();
    await h.render().start(); h.render(); await flush();
    assert.equal(h.render().active, false);
    assert.match(h.render().error, /Allow location access/);
    assert.equal(h.watchers.length, 0);
  } finally { h.close(); }
});

test('the browsing map tracks GPS continuously without starting a route and respects camera-follow changes', async () => {
  const h = harness(true, true, undefined, true);
  try {
    h.noRoute(); h.render().onMapReady(); await flush();
    assert.equal(h.watchers.length, 1);
    h.fix(0, path[0]); let state = h.render();
    assert.equal(state.active, false); assert.equal(state.fix.latitude, path[0].latitude); assert.equal(h.cameras.length, 1);
    assert.equal(h.cameras[0].zoom, 17, 'the map opens at street level around the user');
    assert.equal(h.cameras[0].pitch, 0);
    h.advance(3000); h.fix(0, path[1]); state = h.render();
    assert.equal(state.fix.latitude, path[1].latitude); assert.equal(h.cameras.length, 2);
    h.follow(false); h.render(); h.advance(3000); h.fix(0, path[2]); state = h.render();
    assert.equal(state.fix.latitude, path[2].latitude); assert.equal(h.cameras.length, 2, 'panning stops camera following, not live location');
    h.follow(true); h.render(); assert.equal(h.cameras.length, 3);
    assert.equal(h.permissionRequests, 0); assert.equal(h.reroutes.length, 0); assert.equal(h.watchers.length, 1);
    h.background(); h.render(); assert.equal(h.watchers[0].removed, true);
    h.fix(0, path[0]); assert.equal(h.render().fix.latitude, path[2].latitude, 'a removed watcher cannot overwrite the location');
    h.foreground(); h.render(); await flush(); assert.equal(h.watchers.length, 2);
    h.advance(3000); h.fix(1, path[0]); assert.equal(h.render().fix.latitude, path[0].latitude);
    assert.equal(h.permissionRequests, 0);
  } finally { h.close(); }
});

test('returning to a browsing map restores street-level centering even when the user has not moved', async () => {
  const h = harness(true, true, undefined, true);
  try {
    h.noRoute(); h.render().onMapReady(); await flush();
    h.fix(0, path[0]); h.render(); assert.equal(h.cameras.length, 1);
    h.background(); h.render(); h.foreground(); h.render(); await flush();
    h.render().onMapReady();
    assert.equal(h.cameras.length, 2, 'a new map must not inherit the previous camera movement threshold');
    assert.equal(h.cameras[1].center.latitude, path[0].latitude); assert.equal(h.cameras[1].zoom, 17);
  } finally { h.close(); }
});
test('browsing and navigation hand over a single GPS subscription without rebuilding the route', async () => {
  const h = harness(true, true, undefined, true);
  try {
    h.render().onMapReady(); await flush(); h.fix(0, path[0]); h.render();
    await h.render().start(); h.render(); await flush();
    assert.equal(h.watchers[0].removed, true); assert.equal(h.watchers.filter(w => !w.removed).length, 1);
    h.fix(1, path[1]); assert.equal(h.render().active, true);
    h.render().stop(); h.render(); await flush();
    assert.equal(h.watchers[1].removed, true); assert.equal(h.watchers.filter(w => !w.removed).length, 1);
    h.advance(3000); h.fix(2, path[2]); assert.equal(h.render().fix.latitude, path[2].latitude); assert.equal(h.render().active, false);
  } finally { h.close(); }
});
test('browsing retries failed location updates automatically and reads permission again without opening dialogs', async () => {
  const h = harness(false, false, undefined, true);
  try {
    h.noRoute(); h.render(); await flush(); assert.match(h.render().error, /Allow location/); assert.equal(h.permissionRequests, 0);
    h.permission(true); h.advance(10000); h.render(); await flush(); assert.equal(h.watchers.length, 1);
    h.watchers[0].error(); h.render(); h.advance(10000); h.render(); await flush();
    assert.equal(h.watchers[0].removed, true); assert.equal(h.watchers.filter(w => !w.removed).length, 1);
    h.fix(1, path[0]); assert.equal(h.render().error, ''); assert.equal(h.permissionRequests, 0);
  } finally { h.close(); }
});
test('camera updates wait for map readiness and ignore rapid fixes and stationary GPS jitter', async () => {
  const h = harness();
  try {
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[0]); h.render();
    assert.equal(h.cameras.length, 0);
    h.render().onMapReady();
    assert.equal(h.cameras.length, 1);
    h.fix(0, path[1]); h.render();
    assert.equal(h.cameras.length, 1, 'camera animations cannot overlap on every GPS update');
    h.advance(3000);
    h.fix(0, { latitude: path[0].latitude + 0.000001, longitude: path[0].longitude }); h.render();
    assert.equal(h.cameras.length, 1, 'stationary noise cannot keep recentering the map');
    h.fix(0, path[1]); h.render();
    assert.equal(h.cameras.length, 2);
    assert.equal(h.watchers.length, 1, 'position updates keep one subscription');
  } finally { h.close(); }
});

test('existing permission never opens another permission activity on Start or app resume', async () => {
  const h = harness();
  try {
    h.render().onMapReady();
    await h.render().start(); h.render(); await flush();
    assert.equal(h.permissionRequests, 0);
    assert.equal(h.watchers.length, 1);
    for (let i = 0; i < 3; i++) {
      h.background(); h.render();
      assert.equal(h.watchers[i].removed, true);
      h.foreground(); h.render(); await flush();
      assert.equal(h.permissionRequests, 0, 'resuming must only read permission, never request it');
      assert.equal(h.watchers.length, i + 2);
    }
    h.fix(3, path[0]);
    assert.equal(h.render().fix.latitude, path[0].latitude);
  } finally { h.close(); }
});

test('one permission prompt can background and resume the app without cancelling Start or opening a loop', async () => {
  const h = harness(false, true);
  try {
    h.render().onMapReady();
    h.onPermissionPrompt(async () => {
      h.background(); h.render(); await flush();
      h.foreground(); h.render();
    });
    await h.render().start(); h.render(); await flush();
    assert.equal(h.render().active, true);
    assert.equal(h.permissionRequests, 1);
    assert.equal(h.watchers.length, 1);
    h.fix(0, path[0]);
    assert.equal(h.render().loading, false);
    assert.equal(h.permissionRequests, 1);
  } finally { h.close(); }
});

test('recenter obtains GPS in preview without starting navigation or a continuous watcher', async () => {
  const h = harness();
  try {
    h.render().onMapReady();
    await h.render().recenter();
    const state = h.render();
    assert.equal(state.active, false);
    assert.equal(state.fix.latitude, path[0].latitude);
    assert.equal(state.locating, false);
    assert.equal(h.watchers.length, 0);
    assert.equal(h.cameras.length, 1);
    assert.equal(h.permissionRequests, 0);
  } finally { h.close(); }
});

for (const browse of [true, false]) test(`recenter moves immediately to the newest watched location during ${browse ? 'map browsing' : 'navigation'}`, async () => {
  const h = harness(true, true, undefined, browse);
  try {
    if (browse) h.noRoute();
    h.render().onMapReady();
    if (!browse) await h.render().start();
    h.render(); await flush();
    h.fix(0, path[0]); h.render();
    const recenter = h.render().recenter;
    h.advance(3000); h.fix(0, path[1]); // The watcher may be newer than the last render.
    h.cameras.length = 0;
    const reads = h.permissionReads;
    h.onCurrentPosition(() => new Promise(() => {}));
    const result = recenter();
    assert.equal(h.cameras.length, 1, 'the camera moves before waiting for any GPS promise');
    assert.equal(h.cameras[0].center.latitude, path[1].latitude);
    assert.equal(h.positionRequests, 0); assert.equal(h.permissionReads, reads);
    assert.equal(h.render().locating, false);
    await result;
    assert.equal(h.watchers.length, 1, 'recenter does not restart tracking');
    assert.equal(h.render().active, !browse);
  } finally { h.close(); }
});

test('recenter uses the recent initial map position before a tracking update arrives', async () => {
  const h = harness();
  try {
    const position = h.location(path[1]);
    h.preview({ ...position.coords, timestamp: position.timestamp });
    h.render().onMapReady();
    assert.equal(h.cameras.length, 1, 'opening the map centers the initial GPS reading without another location request');
    const result = h.render().recenter();
    assert.equal(h.cameras.length, 2); assert.equal(h.cameras[0].center.latitude, path[1].latitude);
    assert.equal(h.positionRequests, 0); assert.equal(h.permissionReads, 0);
    await result;
    assert.equal(h.render().active, false);
  } finally { h.close(); }
});

test('recenter obtains a new GPS reading when the displayed position has expired', async () => {
  const h = harness(true, true, undefined, true);
  try {
    h.noRoute(); h.render().onMapReady(); await flush();
    h.fix(0, path[0]); h.render(); h.cameras.length = 0;
    h.advance(16000); h.position(path[2]);
    const pending = h.render().recenter();
    assert.equal(h.cameras.length, 0, 'an expired location is not presented as current');
    assert.equal(h.render().locating, true);
    await pending;
    assert.equal(h.positionRequests, 1); assert.equal(h.cameras.at(-1).center.latitude, path[2].latitude);
    assert.equal(h.render().locating, false);
  } finally { h.close(); }
});

test('leaving the route while permission is pending cannot start navigation later', async () => {
  const h = harness(false, true);
  try {
    h.render();
    let finishPrompt;
    h.onPermissionPrompt(() => new Promise(resolve => { finishPrompt = resolve; }));
    const pending = h.render().start();
    await flush();
    h.blur(); h.render();
    finishPrompt(); await pending; h.render(); await flush();
    assert.equal(h.render().active, false);
    assert.equal(h.watchers.length, 0);
  } finally { h.close(); }
});

test('moving along the route removes travelled segments, while an off-road fix retains the last verified line', async () => {
  const h = harness();
  try {
    h.render().onMapReady();
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[0]);
    assert.equal(h.render().remainingPath.length, 3);
    h.fix(0, { latitude: 3.0015, longitude: 101 });
    const moved = h.render();
    assert.equal(moved.remainingPath.length, 2);
    assert.equal(moved.remainingPath[0].latitude, 3.0015);
    assert.ok(moved.remainingPath.every(point => point.latitude > path[1].latitude));
    h.fix(0, { latitude: 3.0015, longitude: 101.01 });
    const away = h.render();
    assert.equal(away.offRoute, true);
    assert.equal(away.remainingPath, moved.remainingPath);
    away.stop();
    assert.equal(h.render().active, false);
    assert.equal(path[0].latitude, 3, 'stopping can restore the original full preview');
  } finally { h.close(); }
});

const wrongTurn = { latitude: 3, longitude: 101.003 };
async function confirmWrongTurn(h) {
  h.position(wrongTurn);
  h.fix(0, wrongTurn); h.render();
  await flush();
}

test('confirmed wrong turns request one road route through the unvisited charger and subsequent GPS follows the new line', async () => {
  let finish;
  const h = harness(true, true, () => new Promise(resolve => { finish = resolve; }));
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.fix(0, path[0]); h.render();
    await confirmWrongTurn(h);
    assert.equal(h.reroutes.length, 1);
    assert.equal(h.render().rerouting, true);
    const points = h.reroutes[0][0];
    assert.equal(points.length, 3);
    assert.equal(points[0].longitude, wrongTurn.longitude);
    assert.equal(points[1], path[1]);
    assert.equal(points[2], path[2]);
    await h.render().retryRoute();
    assert.equal(h.reroutes.length, 1, 'only one rerouting request may run at once');
    finish([wrongTurn, path[1], path[2]]); await flush();
    let state = h.render();
    assert.equal(state.rerouting, false);
    assert.equal(state.offRoute, false);
    assert.match(state.rerouteNotice, /Route updated/);
    h.fix(0, { latitude: 3.0005, longitude: 101.0015 });
    state = h.render();
    assert.equal(state.offRoute, false, 'progress uses the replacement road geometry');
    assert.equal(path[0].longitude, 101, 'original preview geometry remains unchanged');
  } finally { h.close(); }
});

test('a reached charging stop is omitted from later reroutes only after Continue after charging', async () => {
  const h = harness(true, true, async points => points);
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.fix(0, path[1]); h.render().continueAfterCharging(); h.render();
    await confirmWrongTurn(h);
    assert.equal(h.reroutes[0][0].length, 2);
    assert.equal(h.reroutes[0][0][1], path[2]);
  } finally { h.close(); }
});

test('small GPS jumps and imprecise readings do not send automatic routing requests', async () => {
  const h = harness();
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.fix(0, { latitude: 3, longitude: 101.0002 }); h.render();
    assert.equal(h.reroutes.length, 0, 'small position jitter is inside the route tolerance');
    h.fix(0, wrongTurn, { coords: { ...wrongTurn, accuracy: 150, heading: 90 } }); h.render();
    assert.equal(h.reroutes.length, 0, 'invalid GPS cannot reach the routing service');
    h.position(wrongTurn, { coords: { ...wrongTurn, accuracy: 80, heading: 90 } });
    for (let i = 0; i < 4; i++) {
      h.advance(4000);
      h.fix(0, wrongTurn, { coords: { ...wrongTurn, accuracy: 80, heading: 90 } }); h.render();
      await flush(); h.render();
    }
    assert.equal(h.reroutes.length, 0);
  } finally { h.close(); }
});

test('routing failures retain the previous line and automatic retries are spaced by thirty seconds', async () => {
  const h = harness(true, true, async () => { throw Error('offline'); });
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.fix(0, path[0]); const line = h.render().remainingPath;
    await confirmWrongTurn(h);
    assert.equal(h.render().remainingPath, line);
    assert.match(h.render().rerouteError, /Check your connection/);
    h.advance(29000); h.fix(0, wrongTurn); h.render(); await flush();
    assert.equal(h.reroutes.length, 1);
    h.advance(1000); h.fix(0, wrongTurn); h.render(); await flush();
    assert.equal(h.reroutes.length, 2);
  } finally { h.close(); }
});

test('stopping, backgrounding, leaving or returning to the old route aborts pending rerouting and ignores late results', async () => {
  for (const action of ['stop', 'background', 'blur', 'return', 'invalid']) {
    let finish;
    const h = harness(true, true, () => new Promise(resolve => { finish = resolve; }));
    try {
      h.render().onMapReady(); await h.render().start(); h.render(); await flush();
      await confirmWrongTurn(h);
      const signal = h.reroutes[0][1];
      if (action === 'stop') h.render().stop();
      else if (action === 'return') h.fix(0, path[0]);
      else if (action === 'invalid') h.fix(0, wrongTurn, { coords: { ...wrongTurn, accuracy: 150, heading: 90 } });
      else h[action]();
      h.render();
      assert.equal(signal.aborted, true, action);
      finish([wrongTurn, path[1], path[2]]); await flush();
      assert.equal(h.render().rerouting, false, action);
      assert.equal(h.render().rerouteNotice, '', 'late geometry must not reopen or change the route');
    } finally { h.close(); }
  }
});

async function arriveAtEndpoint(h) {
  h.render().onMapReady();
  await h.render().start(); h.render(); await flush();
  h.fix(0, path[1]); h.render().continueAfterCharging(); h.render();
  h.fix(0, path[2]);
  assert.equal(h.render().arrived, true);
}

test('leaving an arrived destination clears charging eligibility and restores navigation, while returning restores eligibility', async () => {
  const h = harness();
  try {
    await arriveAtEndpoint(h);
    assert.equal(h.render().canContinueCharging, true);
    assert.equal(h.watchers[0].removed, false);
    h.advance(3000); h.fix(0, { latitude: 3.004, longitude: 101 });
    const departed = h.render();
    assert.equal(departed.arrived, false);
    assert.equal(departed.canContinueCharging, false);
    assert.equal(departed.active, true);
    assert.ok(departed.remainingPath.length >= 2, 'leaving must restore the known road line');
    assert.equal(await departed.confirmChargingArrival(), null);
    h.fix(0, path[2]);
    assert.equal(h.render().canContinueCharging, true);
  } finally { h.close(); }
});

test('charging continuation verifies a fresh position instead of trusting the earlier arrived flag', async () => {
  const h = harness();
  try {
    await arriveAtEndpoint(h);
    h.position(path[2]);
    assert.equal(await h.render().confirmChargingArrival(), path[2]);
    assert.equal(h.permissionRequests, 0, 'arrival checking cannot reopen permission activities');
    h.advance(1000);
    h.position({ latitude: 3.006, longitude: 101 });
    assert.equal(await h.render().confirmChargingArrival(), null);
    assert.equal(h.render().arrived, false);
    assert.equal(h.render().canContinueCharging, false);
    assert.match(h.render().error, /no longer near/);
  } finally { h.close(); }
});

test('poor or stale GPS cannot confirm arrival from an older cached fix', async () => {
  for (const invalid of ['stale', 'inaccurate']) {
    const h = harness();
    try {
      await arriveAtEndpoint(h);
      h.advance(6000);
      h.position(path[2], invalid === 'stale' ? { timestamp: Date.now() - 60000 }
        : { coords: { ...path[2], accuracy: 80, heading: 0 } });
      assert.equal(await h.render().confirmChargingArrival(), null);
      assert.equal(h.render().canContinueCharging, false);
      assert.match(h.render().error, /accurate GPS/);
    } finally { h.close(); }
  }
});

test('newer departure fixes override a delayed cached arrival check, and checks cannot open charging after Stop or leaving', async () => {
  for (const action of ['depart', 'stop', 'blur', 'background']) {
    const h = harness();
    try {
      await arriveAtEndpoint(h);
      const oldPosition = h.location(path[2]);
      let finish;
      h.onCurrentPosition(() => new Promise(resolve => { finish = resolve; }));
      const pending = h.render().confirmChargingArrival();
      await flush();
      h.advance(2000);
      if (action === 'depart') h.fix(0, { latitude: 3.005, longitude: 101 });
      else if (action === 'stop') h.render().stop();
      else h[action]();
      h.render(); finish(oldPosition);
      assert.equal(await pending, null, action);
      assert.equal(h.render().canContinueCharging, false, action);
    } finally { h.close(); }
  }
});

test('a fresh accurate off-route fix requests directions immediately without a timer or second GPS acquisition', async () => {
  const h = harness(true, true, async points => points);
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.onCurrentPosition(() => { throw Error('Must reuse the fresh watcher position'); });
    h.fix(0, wrongTurn); h.render();
    assert.equal(h.reroutes.length, 1, 'no clock advancement or additional GPS callback is required');
    await flush();
    assert.equal(h.reroutes[0][0][0].longitude, wrongTurn.longitude);
    assert.equal(h.render().offRoute, false);
    assert.match(h.render().rerouteNotice, /Route updated/);
  } finally { h.close(); }
});

test('travelling backwards along the blue route reroutes automatically and resets progress for the replacement route', async () => {
  const h = harness(true, true, async points => points);
  try {
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[1]); h.render().continueAfterCharging(); h.render();
    h.fix(0, { latitude: 3.0015, longitude: 101 }); h.render();
    // More than 100m backwards but still exactly on the original road line.
    h.position(path[0]); h.fix(0, path[0]);
    assert.equal(h.render().wrongWay, true);
    await flush();
    assert.equal(h.reroutes.length, 1);
    assert.equal(h.reroutes[0][0].length, 2, 'already visited charger is not added again');
    assert.equal(h.render().wrongWay, false);
    assert.equal(h.render().offRoute, false);
    h.fix(0, { latitude: 3.0002, longitude: 101 }); h.render();
    h.advance(30000); await flush();
    assert.equal(h.reroutes.length, 1, 'old progress cannot retrigger on the new route');
  } finally { h.close(); }
});

test('a second wrong turn immediately after a successful reroute does not wait for a cooldown', async () => {
  const h = harness(true, true, async points => points);
  try {
    await h.render().start(); h.render(); await flush();
    h.fix(0, wrongTurn); h.render(); await flush(); h.render();
    assert.equal(h.reroutes.length, 1);
    const nextTurn = { latitude: 3.01, longitude: 101.01 };
    h.fix(0, nextTurn); h.render();
    assert.equal(h.reroutes.length, 2, 'successful rerouting must not delay the next deviation');
    assert.equal(h.reroutes[1][0][0].latitude, nextTurn.latitude);
    await flush();
    assert.equal(h.render().offRoute, false);
  } finally { h.close(); }
});

test('automatic routing refreshes an old watcher position instead of using stale coordinates', async () => {
  const h = harness(true, true, async points => points);
  try {
    await h.render().start(); h.render(); await flush();
    const oldPosition = h.location(wrongTurn);
    h.advance(6000);
    let resolveGps;
    h.onCurrentPosition(() => new Promise(resolve => { resolveGps = resolve; }));
    h.fix(0, wrongTurn, { timestamp: oldPosition.timestamp }); h.render();
    assert.equal(h.reroutes.length, 0, 'only a position within five seconds can skip GPS acquisition');
    resolveGps(h.location(path[0])); await flush();
    assert.equal(h.reroutes.length, 0, 'fresh GPS back on the road needs no replacement route');
    assert.equal(h.render().offRoute, false);
  } finally { h.close(); }
});

test('small backwards GPS jitter does not request new directions', async () => {
  const h = harness(true, true, async points => points);
  try {
    await h.render().start(); h.render(); await flush();
    h.fix(0, path[1]); h.render().continueAfterCharging(); h.render();
    const forward = { latitude: 3.0015, longitude: 101 };
    h.fix(0, forward); h.render();
    h.fix(0, { latitude: 3.0013, longitude: 101 });
    assert.equal(h.render().wrongWay, false);
    await flush();
    assert.equal(h.reroutes.length, 0);
    assert.equal(h.render().wrongWay, false);
  } finally { h.close(); }
});

test('manual retry refreshes GPS and returning to the road during refresh avoids another request', async () => {
  const h = harness(true, true, async () => { throw Error('offline'); });
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.fix(0, wrongTurn); h.render(); await flush(); h.render();
    h.position(wrongTurn);
    await h.render().retryRoute();
    assert.equal(h.reroutes.length, 2, 'manual retry bypasses failure cooldown and refreshes GPS');
    h.render();
    h.position(path[0]);
    await h.render().retryRoute();
    assert.equal(h.reroutes.length, 2, 'a fresh GPS check back on the known route must cancel the detour');
    assert.equal(h.render().offRoute, false);
  } finally { h.close(); }
});

test('automatic retries and GPS timeout errors also work without new movement callbacks', async () => {
  const h = harness(true, true, async () => { throw Error('offline'); });
  try {
    h.render().onMapReady(); await h.render().start(); h.render(); await flush();
    h.position(wrongTurn); h.fix(0, wrongTurn); h.render();
    h.advance(6000); await flush(); h.render();
    assert.equal(h.reroutes.length, 1);
    h.advance(30000); await flush(); h.render();
    assert.equal(h.reroutes.length, 2, 'retry timer must run even while the position stays still');
    h.onCurrentPosition(() => new Promise(() => {}));
    const pending = h.render().retryRoute(); h.render();
    h.advance(10000); await pending;
    assert.match(h.render().rerouteError, /confirm your GPS position/);
    assert.equal(h.render().rerouting, false);
    assert.equal(h.reroutes.length, 2, 'unconfirmed positions cannot reach the road service');
  } finally { h.close(); }
});
