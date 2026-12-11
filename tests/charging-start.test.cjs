const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) {
    if (name in mocks) return mocks[name]; throw Error(name);
  } });
  return module.exports;
}
const model = load('src/models/ChargingStart.ts');
test('trip battery parameters preserve 98 and zero, rejecting malformed values', () => {
  for (const value of [98, '98', ['98']]) assert.equal(model.batteryPercent(value), 98);
  for (const value of [0, '0', ['0']]) assert.equal(model.batteryPercent(value), 0);
  for (const value of [null, undefined, '', ' ', '0x62', [], ['98', '50'], {}, true, NaN, Infinity, -1, 101]) {
    assert.equal(model.batteryPercent(value), undefined);
  }
  assert.equal(model.chargingVehicleId('12'), 12);
  for (const value of [0, -1, '1.2', 'invalid', [], true]) assert.equal(model.chargingVehicleId(value), undefined);
});
test('the session request sends the selected battery and never sends invalid or full values', async () => {
  const calls = [];
  const session = { id: 'test-session', station: 'Charger C', location_id: 'charger-c', provider: 'Test provider', connector: 'Type 2',
    power_kw: 22, status: 'pending_start', is_simulated: true, kwh: null, started_at: null, ended_at: null, updated_at: null,
    warning: null, created_at: new Date().toISOString() };
  const service = load('src/services/RoamingSessionService.ts', {
    '../models/ChargingProximity': require('./helpers/charging-proximity.cjs'),
    '../api/client': { post: async (...args) => { calls.push(args); return { data: { data: session } }; } },
  });
  const fix = { latitude: 3, longitude: 101, accuracy: 5, timestamp: Date.now() };
  await service.startDemoSession('charger-c', 'connector', 12, fix, 98);
  assert.equal(calls[0][1].initial_soc, 98);
  await service.startDemoSession('charger-c', 'connector', 12, fix, 0);
  assert.equal(calls[1][1].initial_soc, 0);
  await service.startDemoSession('charger-c', 'connector', 12, fix, 50, 80);
  assert.equal(calls[2][1].target_soc, 80);
  for (const target of [0, 49, 50, 101]) await assert.rejects(service.startDemoSession('charger-c', 'connector', 12, fix, 50, target));
  for (const value of [NaN, Infinity, -1, 100, 101]) await assert.rejects(service.startDemoSession('charger-c', 'connector', 12, fix, value));
  assert.equal(calls.length, 3);
});
