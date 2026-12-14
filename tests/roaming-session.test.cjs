const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function service(client = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync('src/services/RoamingSessionService.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require(name) {
    if (name === '../api/client') return client;
    if (name === '../models/ChargingProximity') return require('./helpers/charging-proximity.cjs');
    throw Error(name);
  } });
  return module.exports;
}
const fixture = () => ({ id: 'demo-session', location_id: 'demo-location', station: 'Demo', provider: 'Demo provider',
  connector: 'CCS2 · Bay 1', power_kw: 50, status: 'pending_start', is_simulated: true,
  kwh: null, started_at: null, ended_at: null, updated_at: null, warning: null, created_at: '2026-10-30T00:00:00Z' });
const driverLocation = () => ({ latitude: 3.146464, longitude: 101.695892, accuracy: 5, timestamp: Date.now() });
test('unconfirmed meter readings stay unknown and invalid readings are rejected', () => {
  const api = service();
  assert.equal(api.parseDemoSession(fixture()).kwh, null);
  for (const change of [{ kwh: -1 }, { kwh: '0' }, { kwh: NaN }, { status: 'ACCEPTED' }, { is_simulated: false }, { started_at: 'invalid' }]) {
    assert.throws(() => api.parseDemoSession({ ...fixture(), ...change }), /Invalid demo session/);
  }
  assert.equal(api.parseDemoSession({ ...fixture(), status: 'active', kwh: 0.0123 }).kwh, 0.0123);
});
test('start and stop use backend identities and never invent successful charging', async () => {
  const calls = [];
  const api = service({ post: async (...args) => { calls.push(args); return { data: { data: fixture() } }; } });
  const fix = driverLocation();
  const pending = await api.startDemoSession('location-A', 'connector-B', 12, fix);
  assert.equal(pending.status, 'pending_start');
  assert.equal(calls[0][0], '/roaming/sessions');
  assert.equal(calls[0][1].location_id, 'location-A');
  assert.equal(calls[0][1].connector_id, 'connector-B');
  assert.equal(calls[0][1].vehicle_id, 12);
  assert.equal(calls[0][1].driver_location, fix);
  await api.stopDemoSession('session/A');
  assert.equal(calls[1][0], '/roaming/sessions/session%2FA/stop');
});
test('simulated taps send the presented card and selected target to the RFID endpoint', async () => {
  const calls = [];
  const api = service({ post: async (...args) => { calls.push(args); return { data: { data: fixture() } }; } });
  await api.startDemoSession('location-A', 'connector-B', 12, driverLocation(), 79, 80, 'DEMO-BLOCKED-7');
  assert.equal(calls[0][0], '/roaming/rfid/sessions');
  assert.equal(calls[0][1].card_uid, 'DEMO-BLOCKED-7');
  assert.equal(calls[0][1].target_soc, 80);
});
test('network failures propagate and advise checking saved sessions before retrying', async () => {
  const api = service({ post: async () => { throw Error('Network Error'); } });
  await assert.rejects(api.startDemoSession('location', 'connector', 12, driverLocation()), /Network Error/);
  assert.match(api.sessionError(new Error('Network Error')), /check its status before trying again/);
  assert.match(api.sessionError({ response: { status: 401 } }), /sign in again/);
});
test('starting without a vehicle never sends a command, while old sessions remain readable', async () => {
  let calls = 0;
  const api = service({ post: async () => { calls++; } });
  for (const id of [undefined, null, 0, -1, '12']) await assert.rejects(api.startDemoSession('location', 'connector', id), /select a vehicle/);
  assert.equal(calls, 0);
  assert.equal(api.parseDemoSession(fixture()).vehicle, undefined);
  const current = { ...fixture(), vehicle_id: 12, vehicle: 'Demo EV', license_plate: 'CAR 123' };
  assert.equal(api.parseDemoSession(current).license_plate, 'CAR 123');
  assert.throws(() => api.parseDemoSession({ ...current, vehicle_id: '12' }), /Invalid/);
});
test('missing or stale location prevents a start request even with a valid vehicle', async () => {
  let calls = 0;
  const api = service({ post: async () => { calls++; } });
  for (const bad of [undefined, null, { ...driverLocation(), timestamp: Date.now() - 16000 }, { ...driverLocation(), accuracy: 100 }])
    await assert.rejects(api.startDemoSession('location', 'connector', 12, bad), /location|GPS/);
  assert.equal(calls, 0);
});
const billFixture = () => ({ status: 'ready', message: null, data: { record_id: 'cdr-1', is_simulated: true, currency: 'MYR', received_at: '2026-10-30T02:00:00Z',
  lines: [{ type: 'ENERGY', start: '2026-10-30T01:00:00Z', end: '2026-10-30T02:00:00Z', quantity: 10, billed_quantity: 10, unit: 'kWh', unit_price: 0.5, vat_percent: 6, subtotal: 5, tax: 0.3, total: 5.3 }],
  subtotal: 5, tax: 0.3, total: 5.3 } });
test('bill parser keeps pending bills distinct from zero-cost bills', () => {
  const api = service();
  assert.equal(api.parseDemoBill({ status: 'pending', message: 'Waiting for provider', data: null }).data, null);
  assert.equal(api.parseDemoBill(billFixture()).data.total, 5.3);
  assert.throws(() => api.parseDemoBill({ status: 'pending', message: 'Waiting', data: { total: 0 } }), /Invalid demo bill/);
});
test('bill parser rejects incorrect totals, negative money and invalid periods', () => {
  const api = service();
  for (const mutate of [b => b.data.total = 99, b => b.data.lines[0].tax = -1, b => b.data.lines[0].total = '5.3', b => b.data.lines[0].end = b.data.lines[0].start,
    b => b.data.is_simulated = false, b => b.data.lines[0].billed_quantity = 2]) {
    const b = billFixture(); mutate(b); assert.throws(() => api.parseDemoBill(b), /Invalid demo bill/);
  }
});
test('bill retrieval uses the owning-session backend route', async () => {
  let url;
  const api = service({ get: async path => { url = path; return { data: billFixture() }; } });
  assert.equal((await api.getDemoBill('session/A')).data.total, 5.3);
  assert.equal(url, '/roaming/sessions/session%2FA/bill');
});

test('wallet payment sends explicit consent and requires a verified matching receipt', async () => {
  const paid = billFixture(); paid.data.payment = { status: 'paid', method: 'wallet', reference: 'OCPI-reference', paid_at: '2026-11-18T00:00:00Z' };
  const calls = [];
  const api = service({ post: async (...args) => { calls.push(args); return { data: paid }; } });
  assert.equal((await api.payDemoBill('session-A', 'cdr-1')).data.payment.reference, 'OCPI-reference');
  assert.equal(calls[0][1].payment_method, 'wallet'); assert.equal(calls[0][1].record_id, 'cdr-1');
  await assert.rejects(api.payDemoBill('session-A', 'wrong-record'), /verify/);
  const malformed = billFixture(); malformed.data.payment = { ...paid.data.payment, reference: null };
  assert.throws(() => api.parseDemoBill(malformed), /Invalid demo bill/);
  const unverified = service({ post: async () => ({ data: billFixture() }) });
  await assert.rejects(unverified.payDemoBill('session-A', 'cdr-1'), /verify/);
});
test('home resumes a pending or active session with a fresh provider reading', async () => {
  for (const status of ['pending_start', 'active', 'pending_stop']) {
    const calls = [];
    const api = service({ get: async path => {
      calls.push(path);
      return { data: { data: path === '/roaming/sessions'
        ? [{ ...fixture(), id: 'old', status: 'completed' }, { ...fixture(), status }]
        : { ...fixture(), status, kwh: 0.25, updated_at: '2026-10-30T00:01:00Z' } } };
    } });
    const current = await api.getOngoingDemoSession();
    assert.equal(current.status, status);
    assert.equal(current.kwh, 0.25);
    assert.deepEqual(calls, ['/roaming/sessions', '/roaming/sessions/demo-session']);
  }
});
test('home removes completed sessions and does not treat history as ongoing', async () => {
  let calls = 0;
  const api = service({ get: async path => {
    calls++;
    return { data: { data: path === '/roaming/sessions' ? [fixture()] : { ...fixture(), status: 'completed' } } };
  } });
  assert.equal((await api.getOngoingDemoSession()).status, 'completed');
  assert.equal(calls, 2);
  const history = service({ get: async () => ({ data: { data: [{ ...fixture(), status: 'failed' }, { ...fixture(), status: 'completed' }] } }) });
  assert.equal(await history.getOngoingDemoSession(), null);
});
test('home receives provider outage warnings and never interprets network errors as no session', async () => {
  const saved = { ...fixture(), status: 'active', kwh: 0.5, warning: 'Provider unavailable. Last saved reading.' };
  const api = service({ get: async path => ({ data: { data: path === '/roaming/sessions' ? [saved] : saved } }) });
  assert.equal((await api.getOngoingDemoSession()).warning, saved.warning);
  const offline = service({ get: async () => { throw Error('Network Error'); } });
  await assert.rejects(offline.getOngoingDemoSession(), /Network Error/);
});
