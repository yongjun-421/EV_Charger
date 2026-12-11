const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, ...extra, require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
const sessions = load('src/services/RoamingSessionService.ts', { '../api/client': {}, '../models/ChargingProximity': require('./helpers/charging-proximity.cjs') });
const service = client => load('src/services/DemoHistoryService.ts', { '../api/client': client, './RoamingSessionService': sessions });
const row = (id = 'a') => ({ id, location_id: 'station', station: 'Demo station', provider: 'Demo provider', connector: 'CCS2 · bay / 1',
  power_kw: 50, status: 'completed', is_simulated: true, kwh: 0.5, started_at: '2026-10-31T01:00:00Z', ended_at: '2026-10-31T01:01:30Z',
  updated_at: null, warning: null, created_at: '2026-10-31T01:00:00Z', duration_seconds: 90,
  bill: { status: 'ready', currency: 'MYR', total: 0, record_id: 'cdr' } });
test('history accepts verified zero-cost bills and distinguishes pending and legacy bills', () => {
  const api = service({});
  for (const bill of [row().bill, { status: 'pending', currency: null, total: null, record_id: null }, { status: 'unavailable', currency: null, total: null, record_id: null }]) {
    assert.equal(api.parseDemoHistory({ data: [{ ...row(), bill }], next_cursor: null }).data[0].bill.status, bill.status);
  }
});
test('invalid durations, unfinished sessions, incomplete bills and unsafe pagination are rejected', () => {
  const api = service({});
  for (const change of [{ status: 'active' }, { ended_at: null }, { duration_seconds: -1 }, { duration_seconds: 89 }, { kwh: null },
    { bill: { ...row().bill, total: -1 } }, { bill: { ...row().bill, currency: 'USD' } }, { bill: { ...row().bill, status: 'pending' } }]) {
    assert.throws(() => api.parseDemoHistory({ data: [{ ...row(), ...change }], next_cursor: null }), /Invalid/);
  }
  assert.throws(() => api.parseDemoHistory({ data: [row(), row()], next_cursor: null }), /Invalid/);
  assert.throws(() => api.parseDemoHistory({ data: [row()], next_cursor: 'https://other.example/' }), /Invalid/);
});
test('history pagination stays on the member API and rejects non-advancing cursors', async () => {
  const calls = [];
  const api = service({ get: async (...args) => { calls.push(args); return { data: { data: [row()], next_cursor: null } }; } });
  await api.getDemoHistory('next-page');
  assert.equal(calls[0][0], '/roaming/history'); assert.equal(calls[0][1].params.cursor, 'next-page');
  const repeated = service({ get: async () => ({ data: { data: [row()], next_cursor: 'same' } }) });
  await assert.rejects(repeated.getDemoHistory('same'), /did not advance/);
});
function harness() {
  const slots = [], effects = [], requests = []; let cursor, effectCursor;
  const hooks = load('src/viewModels/useDemoHistory.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '../services/DemoHistoryService': { getDemoHistory: page => new Promise((resolve, reject) => requests.push({ page, resolve, reject })) },
  });
  return { requests, render(owner = 'A', focused = true) { cursor = effectCursor = 0; return hooks.useDemoHistory(owner, focused); } };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test('load more deduplicates entries and retains loaded history if the next page fails', async () => {
  const h = harness(); h.render(); h.requests[0].resolve({ data: [row()], next_cursor: 'page2' }); await flush();
  const first = h.render().loadMore(); h.render().loadMore(); assert.equal(h.requests.length, 2);
  h.requests[1].reject(Error('offline')); await first;
  assert.equal(h.render().rows.length, 1); assert.match(h.render().error, /older sessions/);
  const retry = h.render().loadMore(); h.requests[2].resolve({ data: [row(), row('b')], next_cursor: null }); await retry;
  assert.equal(h.render().rows.length, 2); assert.equal(h.render().next, null);
});
test('refresh and navigation ignore older pending requests, including across account changes', async () => {
  const h = harness(); h.render(); h.requests[0].resolve({ data: [row()], next_cursor: 'page2' }); await flush();
  const more = h.render().loadMore();
  h.render().refresh(); h.render();
  h.requests[2].resolve({ data: [row('new')], next_cursor: null }); await flush();
  h.requests[1].resolve({ data: [row('old')], next_cursor: null }); await more;
  assert.equal(h.render().rows[0].id, 'new'); assert.equal(h.render().rows.length, 1);
  assert.equal(h.render('B').rows.length, 0);
  h.render('B', false); h.requests[3].resolve({ data: [row('private')], next_cursor: null }); await flush();
  assert.equal(h.render('B', false).rows.length, 0);
  h.render('B'); h.requests[4].resolve({ data: [row('B-session')], next_cursor: null }); await flush();
  assert.equal(h.render('B').rows[0].id, 'B-session');
});
