const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const model = require('./helpers/charging-proximity.cjs');
const target = { latitude: 3.146464, longitude: 101.695892 };
const fix = (extra = {}) => ({ ...target, accuracy: 5, timestamp: Date.now(), ...extra });
function load(file, mocks, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, ...extra, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
test('charging becomes available within 100 m and blocks leaving, stale GPS, low accuracy and missing coordinates', () => {
  assert.equal(model.chargingProximity(target, fix()).blockReason, '');
  const near = fix({ latitude: target.latitude + 99.5 / 6371000 * 180 / Math.PI });
  const far = fix({ latitude: target.latitude + 100.5 / 6371000 * 180 / Math.PI });
  assert.equal(model.chargingProximity(target, near).blockReason, '');
  assert.match(model.chargingProximity(target, far).blockReason, /within 100 metres/);
  for (const bad of [null, fix({ accuracy: null }), fix({ accuracy: 51 }), fix({ latitude: NaN }), fix({ longitude: 181 }),
    fix({ timestamp: Date.now() - 16000 }), fix({ timestamp: Date.now() + 6000 })]) assert.ok(model.chargingProximity(target, bad).blockReason);
  assert.ok(model.chargingProximity(null, fix()).blockReason);
  assert.equal(model.chargingPoint({ latitude: '', longitude: 0 }), null);
  assert.equal(model.chargingPoint({ latitude: false, longitude: 0 }), null);
});
test('the location check requests a fresh fix, handles denied permissions and never uses a saved map position', async () => {
  let permission = { granted: true, canAskAgain: true }, services = true, position = { coords: fix(), timestamp: Date.now() }, requests = 0, reads = 0;
  const app = { currentState: 'active' }, timers = new Map();
  const api = load('src/services/ChargingLocationService.ts', {
    'react-native': { AppState: app }, '../models/ChargingProximity': model,
    'expo-location': { Accuracy: { High: 4 }, getForegroundPermissionsAsync: async () => permission,
      requestForegroundPermissionsAsync: async () => { requests++; return permission; }, hasServicesEnabledAsync: async () => services,
      getCurrentPositionAsync: async () => { reads++; return position; },
    },
  }, { setTimeout: fn => { timers.set(1, fn); return 1; }, clearTimeout: id => timers.delete(id) });
  const reading = await api.readChargingFix(); assert.equal(reading.latitude, target.latitude); assert.equal(reads, 1); assert.equal(timers.size, 0);
  permission = { granted: false, canAskAgain: true }; await assert.rejects(api.readChargingFix(), /Allow location/); assert.equal(requests, 1); assert.equal(reads, 1);
  await assert.rejects(api.readChargingFix(false), /Allow location/); assert.equal(requests, 1);
  permission = { granted: true }; services = false; await assert.rejects(api.readChargingFix(), /Turn on/);
  services = true; position = { coords: fix(), timestamp: Date.now() - 16000 }; await assert.rejects(api.readChargingFix(), /out of date/);
  app.currentState = 'background'; await assert.rejects(api.readChargingFix(), /Return to the app/);
});
test('location tracking disables Start when moving away or when a reading expires, and cleans up on blur', async () => {
  const states = [], refs = [], effects = [], clocks = new Map(), reads = []; let cursor, effectCursor, timer = 0, watch, removed = 0, focused = true, now = Date.now();
  const api = load('src/viewModels/useChargingProximity.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in refs)) refs[i] = { current: initial }; return refs[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((v, j) => v !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    '@react-navigation/native': { useIsFocused: () => focused },
    'expo-location': { Accuracy: { High: 4 }, getForegroundPermissionsAsync: async () => ({ granted: true }),
      watchPositionAsync: async (options, fn) => { assert.equal(options.mayShowUserSettingsDialog, false); watch = fn; return { remove() { removed++; } }; } },
    '../models/ChargingProximity': model, '../services/ChargingLocationService': { readChargingFix: () => new Promise(resolve => reads.push(resolve)) },
  }, { Date: class extends Date { static now() { return now; } }, setInterval: fn => { clocks.set(++timer, fn); return timer; }, clearInterval: id => clocks.delete(id), setTimeout, clearTimeout });
  const render = () => { cursor = effectCursor = 0; return api.useChargingProximity(target); };
  render(); await new Promise(resolve => setImmediate(resolve)); reads[0](fix({ timestamp: now })); await new Promise(resolve => setImmediate(resolve));
  assert.equal(render().blockReason, '');
  watch({ coords: fix({ latitude: target.latitude + 0.01 }), timestamp: now }); assert.match(render().blockReason, /within 100 metres/);
  watch({ coords: fix(), timestamp: now }); assert.equal(render().blockReason, '');
  now += 16000; for (const fn of clocks.values()) fn(); assert.match(render().blockReason, /out of date/);
  focused = false; render(); assert.equal(removed, 1); assert.equal(clocks.size, 0);
  watch({ coords: fix(), timestamp: now }); assert.ok(render().blockReason);
  effects.forEach(e => e.cleanup?.());
});

function proximityHarness() {
  const states = [], refs = [], effects = [], timers = new Map(), reads = [];
  let cursor = 0, effectCursor = 0, timer = 0, watch, focused = true, removed = 0, now = Date.now();
  const api = load('src/viewModels/useChargingProximity.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in refs)) refs[i] = { current: initial }; return refs[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((v, j) => v !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    '@react-navigation/native': { useIsFocused: () => focused },
    'expo-location': { Accuracy: { High: 4 }, getForegroundPermissionsAsync: async () => ({ granted: true }),
      watchPositionAsync: async (_, callback) => { watch = callback; return { remove() { removed++; } }; } },
    '../models/ChargingProximity': { ...model, chargingFixError: fix => model.chargingFixError(fix, now),
      chargingProximity: (target, fix, time = now) => model.chargingProximity(target, fix, time) },
    '../services/ChargingLocationService': { readChargingFix: () => new Promise((resolve, reject) => reads.push({ resolve, reject })) },
  }, {
    Error,
    Date: class extends Date { static now() { return now; } },
    setInterval: (fn, delay) => { timers.set(++timer, { fn, delay, last: now }); return timer; },
    clearInterval: id => timers.delete(id), setTimeout, clearTimeout,
  });
  return {
    reads, get removed() { return removed; }, get timerCount() { return timers.size; },
    render() { cursor = effectCursor = 0; return api.useChargingProximity(target); },
    position(extra = {}) { return fix({ timestamp: now, ...extra }); },
    watch(extra = {}) { watch({ coords: this.position(extra), timestamp: extra.timestamp ?? now }); },
    advance(ms) { now += ms; for (const item of timers.values()) if (now - item.last >= item.delay) { item.last = now; item.fn(); } },
    focus(value) { focused = value; return this.render(); },
    cleanup() { effects.forEach(effect => effect.cleanup?.()); },
  };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('stationary GPS is renewed automatically before expiry and recovers without reopening the charger', async () => {
  const h = proximityHarness();
  try {
    h.render(); await settle(); h.reads[0].resolve(h.position()); await settle();
    assert.equal(h.render().blockReason, '');
    h.advance(10000);
    assert.equal(h.reads.length, 2, 'renew even when the watch has no movement callbacks');
    h.advance(6000); assert.match(h.render().blockReason, /out of date/);
    assert.equal(h.reads.length, 2, 'do not overlap automatic requests');
    h.reads[1].resolve(h.position()); await settle();
    assert.equal(h.render().blockReason, '');
    h.focus(false); assert.equal(h.removed, 1); assert.equal(h.timerCount, 0);
    h.advance(20000); assert.equal(h.reads.length, 2);
  } finally { h.cleanup(); }
});

test('a newer watch fix wins over an older or failed initial request, and Start uses fresh GPS', async () => {
  for (const fail of [false, true]) {
    const h = proximityHarness();
    try {
      h.render(); await settle(); h.watch();
      if (fail) h.reads[0].reject(Error('Your location reading is out of date.'));
      else h.reads[0].resolve(h.position({ timestamp: Date.now() - 1000, latitude: target.latitude + 0.01 }));
      await settle();
      assert.equal(h.render().blockReason, '');
      const checked = await h.render().checkNow();
      assert.equal(checked.latitude, target.latitude);
      assert.equal(h.reads.length, 1, 'no redundant one-shot request while a fresh watch fix is available');
    } finally { h.cleanup(); }
  }
});

test('failed Start checks recover on fresh GPS, keep the 100 m restriction and reject checks across screen changes', async () => {
  const h = proximityHarness();
  try {
    h.render(); await settle(); h.reads[0].resolve(h.position()); await settle();
    h.advance(16000); h.render();
    const failed = assert.rejects(h.render().checkNow(), /out of date/);
    h.reads[2].reject(Error('Your location reading is out of date.'));
    await failed; assert.match(h.render().blockReason, /out of date/);
    h.watch(); assert.equal(h.render().blockReason, '', 'fresh GPS clears the failed check warning');
    h.watch({ latitude: target.latitude + 0.01 });
    await assert.rejects(h.render().checkNow(), /within 100 metres/);
    h.watch(); h.advance(6000); h.render();
    const abandoned = assert.rejects(h.render().checkNow(), /Open the charger again/);
    h.focus(false); h.focus(true); await settle();
    h.reads[3].resolve(h.position()); await abandoned;
  } finally { h.cleanup(); }
});
