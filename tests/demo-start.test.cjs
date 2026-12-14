const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, setTimeout: fn => { scheduled = fn; return fn; },
    clearTimeout: fn => { if (scheduled === fn) scheduled = null; }, require(name) {
    if (!(name in mocks)) throw Error(name); return mocks[name];
  } });
  return module.exports;
}
let scheduled;
const rules = load('src/models/DemoChargingAvailability.ts', {});
const fixture = () => ({ id: 'station', is_simulated: true, stale: false, connectors: [
  { id: 'occupied', availability: 'occupied', tariffs: [{ status: 'active' }] },
  { id: 'available', availability: 'available', tariffs: [{ status: 'active' }] },
] });
test('start eligibility explains stale, occupied and missing-price connectors and picks an available default', () => {
  const l = fixture();
  assert.equal(rules.preferredConnectorId(l, ''), 'available');
  assert.equal(rules.preferredConnectorId(l, 'occupied'), 'occupied');
  assert.equal(rules.demoStartBlockReason(l, l.connectors[1]), null);
  assert.match(rules.demoStartBlockReason({ ...l, stale: true }, l.connectors[1]), /out of date/);
  assert.match(rules.demoStartBlockReason(l, l.connectors[0]), /already in use/);
  assert.match(rules.demoStartBlockReason(l, { ...l.connectors[1], tariffs: [] }), /prices are unavailable/);
});
test('availability distinguishes another driver, an active turn and a free bay', () => {
  const [busy, free] = fixture().connectors;
  assert.equal(rules.bayStatus(free), 'Available');
  assert.equal(rules.bayStatus(busy), 'In use by another driver · 0 waiting');
  assert.match(rules.bayStatus({ ...busy, waiting_count: 2 }), /2 waiting/);
  assert.match(rules.bayStatus({ ...busy, turn_active: true, waiting_count: 1 }), /countdown.*1 waiting/);
  assert.match(rules.demoStartBlockReason(fixture(), { ...free, turn_active: true }), /held/);
  assert.match(rules.demoStartBlockReason(fixture(), { ...free, waiting_count: 2 }), /held/);
});
test('live updates preserve the selected bay while its queue changes', async () => {
  const data = fixture();
  const h = harness(async () => structuredClone(data), async () => '');
  h.render(); await flush();
  h.render().selectConnector('occupied');
  h.render();
  data.connectors[0].waiting_count = 3;
  await scheduled();
  assert.equal(h.render().connector.id, 'occupied');
  assert.equal(h.render().connector.waiting_count, 3);
  h.render().selectConnector('available');
  assert.equal(rules.bayStatus(h.render().connector), 'Available');
});
function harness(fetch, refresh, requestedConnectorId = '') {
  let cursor, effectCursor, focused = true;
  const slots = [], effects = [];
  const hooks = load('src/viewModels/useTariffViewModel.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '@react-navigation/native': { useIsFocused: () => focused },
    '../models/DemoChargingAvailability': rules,
    '../services/TariffService': { fetchTariffLocation: fetch, tariffErrorMessage: () => 'Load failed' },
    '../services/RoamingService': { refreshRoamingCatalog: refresh, roamingError: () => 'Refresh failed' },
  });
  return { render(focus = true) { focused = focus; cursor = effectCursor = 0; return hooks.useTariffViewModel(false, 'station', true, requestedConnectorId); } };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test('opening and returning to the panel refreshes provider availability before enabling start', async () => {
  let refreshed = 0;
  const h = harness(async () => ({ ...fixture(), stale: refreshed === 0 }), async () => { refreshed++; return 'Refreshed'; });
  h.render(); await flush();
  const result = h.render();
  assert.equal(refreshed, 1); assert.equal(result.loading, false);
  assert.equal(result.connector.id, 'available');
  assert.equal(rules.demoStartBlockReason(result.location, result.connector), null);
  h.render(false); h.render(); await flush();
  assert.equal(refreshed, 2);
  await h.render().reload(); h.render(); await flush();
  assert.equal(refreshed, 3, 'manual reload must not make two refresh requests');
});
test('refresh failures block starting with cached availability and late responses do not update closed panels', async () => {
  const h = harness(async () => fixture(), async () => { throw Error('Offline'); });
  h.render(); await flush();
  const result = h.render();
  assert.equal(result.location.stale, true);
  assert.match(rules.demoStartBlockReason(result.location, result.connector), /out of date/);
  let resolve;
  const closed = harness(() => new Promise(r => { resolve = r; }), async () => { throw Error('Should not refresh while hidden'); });
  closed.render(); closed.render(false); resolve(fixture()); await flush();
  assert.equal(closed.render(false).location, null);
});

test('scanned occupied connectors stay selected and cannot silently switch to another available connector', async () => {
  const h = harness(async () => fixture(), async () => 'Refreshed', 'occupied');
  h.render(); await flush();
  assert.equal(h.render().connector.id, 'occupied');
  assert.match(rules.demoStartBlockReason(h.render().location, h.render().connector), /already in use/);
  await h.render().reload(); h.render(); await flush();
  assert.equal(h.render().connector.id, 'occupied');
  h.render().selectConnector('available');
  assert.equal(h.render().connector.id, 'available', 'the user can explicitly choose another connector');
});

test('a scanned connector removed during refresh remains unavailable until the user explicitly selects another', async () => {
  let location = fixture();
  const h = harness(async () => location, async () => 'Refreshed', 'available');
  h.render(); await flush();
  assert.equal(h.render().connector.id, 'available');
  location = { ...fixture(), connectors: [fixture().connectors[0]] };
  await h.render().reload(); h.render(); await flush();
  assert.equal(h.render().connector, undefined);
  assert.equal(h.render().requestedConnectorMissing, true);
  assert.ok(rules.demoStartBlockReason(h.render().location, h.render().connector));
  h.render().selectConnector('occupied');
  assert.equal(h.render().requestedConnectorMissing, false);
});
