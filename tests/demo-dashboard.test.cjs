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
const totals = (ids = []) => ({ is_simulated: true, currency: 'MYR', completed_sessions: ids.length, billed_sessions: 0, pending_bills: ids.length,
  unavailable_bills: 0, pending_bill_session_id: ids[0] ?? null, pending_bill_session_ids: ids,
  total_charging_seconds: 60, total_energy_kwh: 1, total_cost: ids.length ? null : 0, estimated_co2_kg: 0.58, co2_factor_kg_per_kwh: 0.58 });
test('dashboard preserves unknown cost and validates counts, money and pending identities', () => {
  const api = load('src/services/DemoDashboardService.ts', { '../api/client': {} });
  assert.equal(api.parseDemoDashboard(totals(['a'])).total_cost, null);
  assert.equal(api.parseDemoDashboard(totals()).total_cost, 0);
  for (const change of [{ total_cost: 0 }, { completed_sessions: 2 }, { pending_bill_session_ids: [] }, { total_energy_kwh: -1 }, { is_simulated: false }]) {
    assert.throws(() => api.parseDemoDashboard({ ...totals(['a']), ...change }), /Invalid demo dashboard/);
  }
  assert.throws(() => api.parseDemoDashboard(totals(['a', 'a'])), /Invalid demo dashboard/);
  assert.equal(api.formatDemoDuration(3661), '1h 1m 1s');
});
test('dashboard uses its own backend route', async () => {
  let called;
  const api = load('src/services/DemoDashboardService.ts', { '../api/client': { get: async url => { called = url; return { data: { data: totals() } }; } } });
  await api.getDemoDashboard(); assert.equal(called, '/roaming/dashboard');
});
function harness() {
  const slots = [], effects = [], requests = [], timers = new Map(); let cursor, effectCursor, timer = 0;
  const hooks = load('src/viewModels/useDemoDashboard.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    'react-native': { AppState: { currentState: 'active', addEventListener() { return { remove() {} }; } } },
    '../services/DemoDashboardService': { getDemoDashboard: () => new Promise((resolve, reject) => requests.push({ kind: 'summary', resolve, reject })) },
    '../services/RoamingSessionService': { getDemoBill: id => new Promise((resolve, reject) => requests.push({ kind: 'bill', id, resolve, reject })) },
  }, { setTimeout(fn) { timers.set(++timer, fn); return timer; }, clearTimeout(id) { timers.delete(id); } });
  return { requests, timers, render(owner = 'A', focused = true) { cursor = effectCursor = 0; return hooks.useDemoDashboard(owner, focused, 0); },
    tick() { const [id, fn] = timers.entries().next().value; timers.delete(id); fn(); } };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test('one unavailable bill does not block other final costs from reaching the dashboard', async () => {
  const h = harness(); h.render(); h.requests[0].resolve(totals(['unavailable', 'ready'])); await flush();
  assert.equal(h.requests[1].id, 'unavailable');
  h.requests[1].resolve({ status: 'unavailable', message: 'Provider unavailable', data: null }); await flush();
  h.tick(); h.requests[2].resolve(totals(['unavailable', 'ready'])); await flush();
  assert.equal(h.requests[3].id, 'ready');
  h.requests[3].resolve({ status: 'ready', data: { total: 1.06 } }); await flush();
  assert.equal(h.requests[4].kind, 'summary');
  const updated = { ...totals(['unavailable']), completed_sessions: 2, billed_sessions: 1, total_cost: 1.06 };
  h.requests[4].resolve(updated); await flush();
  assert.equal(h.render().data.total_cost, 1.06); assert.equal(h.render().data.pending_bills, 1);
});
test('dashboard retains totals during outages and ignores results after navigation or account changes', async () => {
  const h = harness(); h.render(); h.requests[0].resolve(totals()); await flush();
  h.tick(); h.requests[1].reject(Error('offline')); await flush();
  assert.equal(h.render().data.total_energy_kwh, 1); assert.match(h.render().error, /out of date/);
  h.tick(); h.render('B'); h.requests[2].resolve({ ...totals(), total_energy_kwh: 99 }); await flush();
  assert.equal(h.render('B').data, null);
  h.render('B', false); h.requests[3].resolve(totals()); await flush();
  assert.equal(h.render('B', false).data, null); assert.equal(h.timers.size, 0);
});
