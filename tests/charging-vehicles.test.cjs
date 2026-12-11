const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
const car = id => ({ id, name: 'Demo EV', licensePlate: `TEST ${id}`, isDefault: id === 1 });
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness() {
  const slots = [], effects = [], requests = []; let cursor, effectCursor;
  const feature = load('src/viewModels/useChargingVehicles.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], n => { slots[i] = typeof n === 'function' ? n(slots[i]) : n; }]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '../services/ChargingVehicleService': { getChargingVehicles: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) },
  });
  return { requests, render(owner = 'A', focused = true, preferredId) { cursor = effectCursor = 0; return feature.useChargingVehicles(owner, focused, preferredId); } };
}

test('the trip vehicle is selected only if it still belongs to the current account', async () => {
  const h = harness(); h.render('A', true, 2);
  h.requests[0].resolve([car(1), car(2)]); await flush();
  assert.equal(h.render('A', true, 2).selected.id, 2);
  h.render('A', true, 2).select(1);
  assert.equal(h.render('A', true, 2).selected.id, 1, 'the user can change the trip vehicle');
  const missing = harness(); missing.render('A', true, 99);
  missing.requests[0].resolve([car(1)]); await flush();
  assert.equal(missing.render('A', true, 99).selected, null);
});
test('charging needs explicit vehicle selection and refresh removes a deleted selection', async () => {
  const h = harness(); h.render(); h.requests[0].resolve([car(1), car(2)]); await flush();
  assert.equal(h.render().selected, null); assert.match(h.render().blockReason, /Choose/);
  h.render().select(2); assert.equal(h.render().selected.id, 2); assert.equal(h.render().blockReason, null);
  h.render().refresh(); h.render(); assert.match(h.render().blockReason, /Loading/);
  h.requests[1].resolve([car(1)]); await flush();
  assert.equal(h.render().selected, null); assert.match(h.render().blockReason, /Choose/);
});
test('returning from Add Vehicle refreshes choices, and failed refresh prevents charging', async () => {
  const h = harness(); h.render(); h.requests[0].resolve([]); await flush();
  assert.match(h.render().blockReason, /Add a vehicle/);
  h.render('A', false); h.render(); h.requests[1].resolve([car(3)]); await flush();
  h.render().select(3); assert.equal(h.render().blockReason, null);
  h.render().refresh(); h.render(); h.requests[2].reject(Error('Offline')); await flush();
  assert.equal(h.render().selected.id, 3); assert.match(h.render().blockReason, /Could not load/);
});
test('vehicles from a previous account or a closed panel cannot populate the current chooser', async () => {
  const h = harness(); h.render(); h.render('B');
  h.requests[0].resolve([car(1)]); await flush(); assert.equal(h.render('B').rows.length, 0);
  h.requests[1].resolve([car(2)]); await flush(); h.render('B').select(2);
  assert.equal(h.render('B').selected.id, 2);
  h.render(null); assert.equal(h.render(null).selected, null);
  h.render('B'); h.render('B', false); h.requests[2].resolve([car(9)]); await flush();
  assert.equal(h.render('B', false).rows.length, 0);
});
test('vehicle choices use member API data and reject unusable identities', async () => {
  let url;
  const service = rows => load('src/services/ChargingVehicleService.ts', { '../api/client': { get: async path => { url = path; return { data: { data: rows } }; } } });
  const raw = { id: 1, license_plate: 'CAR 123', is_default: true, model: { name: 'Compact', brand: { name: 'Demo' } } };
  const rows = await service([raw]).getChargingVehicles();
  assert.equal(url, '/vehicles'); assert.equal(rows[0].name, 'Demo Compact'); assert.equal(rows[0].licensePlate, 'CAR 123');
  for (const invalid of [[{ ...raw, id: null }], [{ ...raw, license_plate: '' }], [raw, raw], null]) {
    await assert.rejects(service(invalid).getChargingVehicles());
  }
});
