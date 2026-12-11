const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { module, exports: module.exports, Date, ...globals, require(name) {
    if (!(name in mocks)) throw Error(name); return mocks[name];
  } });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts');
const model = load('src/models/NavigationHeading.ts', { './RouteProgress': progress });
const flush = () => new Promise(resolve => setImmediate(resolve));

test('heading validation respects true north and uses GPS course only with fresh movement evidence', () => {
  const fix = { heading: 90, speed: 4, accuracy: 5, timestamp: 10000 };
  assert.equal(model.travelHeading(fix, 10000), 90);
  for (const changed of [{ speed: 0 }, { speed: null }, { speed: Infinity }, { heading: -1 }, { accuracy: 80 }, { timestamp: 0 }]) {
    assert.equal(model.travelHeading({ ...fix, ...changed }, 10000), null);
  }
  assert.equal(model.compassHeading({ trueHeading: 360, magHeading: 20, accuracy: 3 }), 0);
  assert.equal(model.compassHeading({ trueHeading: -1, magHeading: 20, accuracy: 3 }), null);
  assert.equal(model.compassHeading({ trueHeading: 90, magHeading: 90, accuracy: 0 }), null);
  assert.equal(model.headingDifference(359, 1), 2);
  assert.equal(model.headingDifference(1, 359), -2);
});

test('route orientation is relative to the user heading, including left, right and behind', () => {
  const path = [{ latitude: 3, longitude: 101 }, { latitude: 3.01, longitude: 101 }];
  assert.equal(model.routeFacingHint(path, path[0], 0), null);
  assert.equal(model.routeFacingHint(path, path[0], 90), 'Route direction: to your left');
  assert.equal(model.routeFacingHint(path, path[0], 270), 'Route direction: to your right');
  assert.equal(model.routeFacingHint(path, path[0], 180), 'Route direction: behind you');
  assert.equal(model.routeFacingHint(path, path[1], 180), null);
  assert.equal(model.routeFacingHint(path, path[0], null), null);
});

function harness(granted = true, deferred = false) {
  const slots = [], effects = [], watchers = [], timers = new Map();
  let cursor, effectCursor, now = 10000, timerId = 0, finishSubscription;
  class Clock extends Date { static now() { return now; } }
  const clocks = { Date: Clock,
    setTimeout(fn, delay) { const id = ++timerId; timers.set(id, { fn, due: now + delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  const headingModel = load('src/models/NavigationHeading.ts', { './RouteProgress': progress }, clocks);
  const hook = load('src/viewModels/useNavigationHeading.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial;
        return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i];
        if (!old || deps.some((dep, j) => dep !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '../models/NavigationHeading': headingModel,
    'expo-location': {
      getForegroundPermissionsAsync: async () => ({ granted }),
      watchHeadingAsync: async (callback, error) => {
        const watcher = { callback, error, removed: false }; watchers.push(watcher);
        const subscription = { remove() { watcher.removed = true; } };
        return deferred ? new Promise(resolve => { finishSubscription = () => resolve(subscription); }) : subscription;
      },
    },
  }, clocks);
  return {
    watchers,
    finish() { finishSubscription(); },
    render(fix = null, enabled = true) { cursor = effectCursor = 0; return hook.useNavigationHeading(fix, enabled); },
    compass(heading, accuracy = 3) { watchers.at(-1).callback({ trueHeading: heading, magHeading: heading, accuracy }); },
    advance(ms) { now += ms; for (const [id, timer] of [...timers]) if (timer.due <= now) { timers.delete(id); timer.fn(); } },
    close() { effects.forEach(effect => effect?.cleanup?.()); },
  };
}

test('stationary rotation follows the compass; moving course wins until its GPS fix expires', async () => {
  const h = harness();
  try {
    h.render(); await flush(); h.compass(270);
    assert.equal(h.render().heading, 270);
    const moving = { heading: 90, speed: 4, accuracy: 5, timestamp: 10000 };
    assert.equal(h.render(moving).heading, 90, 'rotating a phone cannot reverse driving instructions');
    h.advance(200); h.compass(180);
    assert.equal(h.render(moving).heading, 90);
    h.advance(4801);
    assert.equal(h.render(moving).heading, 180, 'stale course must yield to current compass orientation');
    h.compass(180, 0);
    assert.equal(h.render(moving).heading, null, 'unknown direction must not point falsely north');
  } finally { h.close(); }
});

test('heading watcher cleans up on background/blur, ignores late updates and checks existing permission only', async () => {
  const h = harness();
  try {
    h.render(); await flush(); h.compass(90);
    assert.equal(h.render(null, false).heading, null);
    assert.equal(h.watchers[0].removed, true);
    h.compass(270);
    assert.equal(h.render(null, false).heading, null);
    h.render(); await flush();
    assert.equal(h.watchers.length, 2);
    assert.equal(h.render().heading, null, 'resuming waits for a current compass reading');
  } finally { h.close(); }
  const denied = harness(false);
  try { denied.render(); await flush(); assert.equal(denied.watchers.length, 0); }
  finally { denied.close(); }
});

test('a heading subscription resolving after leaving the screen is removed', async () => {
  const h = harness(true, true);
  h.render(); await flush(); h.close(); h.finish(); await flush();
  assert.equal(h.watchers[0].removed, true);
});
