const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { module, exports: module.exports, ...extra, require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
const totals = (ids = []) => ({ is_simulated: true, currency: 'MYR', completed_sessions: ids.length, billed_sessions: 0, pending_payments: 0, pending_bills: ids.length,
  unavailable_bills: 0, pending_bill_session_id: ids[0] ?? null, pending_bill_session_ids: ids,
  total_charging_seconds: 60, total_energy_kwh: 1, total_cost: ids.length ? null : 0, estimated_co2_kg: 0.58, co2_factor_kg_per_kwh: 0.58 });
function harness() {
  const slots = [], effects = [], requests = [], timers = new Map(); let cursor, effectCursor, timer = 0;
  const hooks = load('src/viewModels/useChargingDashboard.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], next => { slots[i] = typeof next === 'function' ? next(slots[i]) : next; }]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    'react-native': { AppState: { currentState: 'active', addEventListener() { return { remove() {} }; } } },
    '../services/ChargingRecordsService': { getChargingDashboard: () => new Promise((resolve, reject) => requests.push({ kind: 'summary', resolve, reject })) },
    '../services/RoamingSessionService': { getDemoBill: id => new Promise((resolve, reject) => requests.push({ kind: 'bill', id, resolve, reject })) },
  }, { setTimeout(fn) { timers.set(++timer, fn); return timer; }, clearTimeout(id) { timers.delete(id); } });
  return { requests, timers, render(owner = 'A', focused = true) { cursor = effectCursor = 0; return hooks.useChargingDashboard(owner, focused, 0); },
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

test('Home charging summary shows energy, unpaid payment count, completed sessions and cost with a history link', () => {
  const jsx = (type, props) => ({ type, props }); let opened = 0;
  const card = load('src/components/ChargingDashboardCard.tsx', {
    react: {}, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button', ActivityIndicator: 'Spinner' },
  }).default;
  const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
  const data = { ...totals(), completed_sessions: 6, pending_payments: 2, total_energy_kwh: 10.25, total_cost: 23.5,
    simulated_sessions: 0, pending_bills: 0, unavailable_bills: 0 };
  const render = value => card({ summary: { data: value, loading: false, error: '', billNotice: '' }, onViewSessions: () => opened++ });
  const values = tree => nodes(tree).filter(node => node.type === 'Text').map(node => [node.props.children].flat(Infinity).join(''));
  const text = values(render(data));
  for (const expected of ['Total energy charged', '10.2500 kWh', 'Pending payments', '2', 'Completed sessions', '6', 'Charging cost', 'MYR 23.50'])
    assert.ok(text.includes(expected), expected);
  assert.equal(text.some(value => /CO₂|Charging time/.test(value)), false);
  nodes(render(data)).find(node => node.type === 'Button').props.onPress(); assert.equal(opened, 1);
  assert.ok(values(render({ ...data, pending_payments: 0, total_cost: 0 })).includes('MYR 0.00'));
  assert.equal(values(render(null)).filter(value => value === '—').length, 4, 'unloaded totals must not appear as paid or free');
});

test('monthly limits use exact cents and distinguish near, reached and overspent states', () => {
  const jsx = (type, props) => ({ type, props });
  const { default: card, budgetCents } = load('src/components/MonthlyBudget.tsx', {
    react: { useState: value => [value, () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button' }, '../api/client': {},
  });
  assert.equal(budgetCents('0.01'), 1);
  assert.equal(budgetCents('123.4'), 12340);
  for (const invalid of ['', '0', '-1', '1.001', '1000000', '1e2']) assert.equal(budgetCents(invalid), null);
  const render = spent => JSON.stringify(card({ data: { month: 'December 2026', spent_cents: spent, limit_cents: 1000, missing: 0 } }));
  assert.match(render(799), /RM 2.01 remaining/);
  assert.match(render(800), /Approaching limit/);
  assert.match(render(1000), /Monthly limit reached/);
  assert.match(render(1010), /RM 0.10 over budget/);
});

test('Home shows queue position, timed claim and leave controls', () => {
  const jsx = (type, props) => ({ type, props });
  const queue = { ticket: { station: { name: 'Charger A' }, label: 'Bay 1', position: 2, count: 3 }, deadline: null };
  const card = load('src/components/ChargingQueueCard.tsx', {
    react: { useState: initial => [initial(), () => {}], useEffect() {} }, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button' }, '../context/QueueContext': { useQueue: () => queue },
  }).default;
  assert.match(JSON.stringify(card()), /Position .*2.*3.*Leave queue/);
  assert.doesNotMatch(JSON.stringify(card()), /Open charger/);
  queue.deadline = Date.now() + 120000;
  assert.match(JSON.stringify(card()), /Your turn.*Open charger/);
});

test('queue opens the exact bay on promotion, waits for release and alerts once on expiry', async () => {
  let cursor = 0, path = '/', tick, response;
  const state = [], events = [], alerts = [], acknowledgements = [];
  const jsx = (type, props) => ({ type, props });
  const react = {
    createContext: () => ({ Provider: 'Queue' }),
    useState(value) {
      const i = cursor++;
      if (!(i in state)) state[i] = value;
      return [state[i], next => { state[i] = next; }];
    },
    useRef(value) { const i = cursor++; return state[i] ??= { current: value }; },
    useEffect(fn, deps) {
      const i = cursor++, last = state[i];
      if (!last || deps.some((item, j) => item !== last.deps[j])) {
        last?.cleanup?.();
        state[i] = { deps, cleanup: fn() };
      }
    },
  };
  const native = { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    Alert: { alert: (...args) => alerts.push(args) } };
  const app = load('src/context/QueueContext.tsx', {
    react, 'react/jsx-runtime': { jsx }, 'react-native': native,
    'expo-router': { usePathname: () => path, router: { push: route => { events.push(route); path = route; } } },
    './AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'demo' }) },
    '../api/client': { get: async () => ({ data: response }), delete: async url => acknowledgements.push(url) },
  }, { setTimeout: fn => { tick = fn; }, clearTimeout() {} });
  function render() { cursor = 0; return app.QueueProvider({}).props.value; }
  const ticket = { id: 23, position: 2, count: 2, connector_id: 'bay-3', expires_at: null };
  response = { data: ticket };
  render(); await flush(); render(); await flush();
  assert.equal(events.length, 0);
  response = { data: { ...ticket, position: 1, count: 1 } };
  await tick();
  const first = render();
  assert.equal(first.ticket.connector_id, 'bay-3');
  assert.equal(first.deadline, null);
  assert.deepEqual(events, ['/queueTurn']);
  path = '/';
  response.data = { ...response.data, server_time: '2026-12-11T10:00:00+08:00', expires_at: '2026-12-11T10:02:00+08:00' };
  await tick();
  assert.ok(render().deadline - Date.now() > 119000);
  assert.deepEqual(events, ['/queueTurn', '/queueTurn']);
  await tick(); render();
  assert.equal(events.length, 2);
  response = { data: null, missed: { ticket_id: 23, station: 'Charger A', bay: 'Bay 3', passed_on: true } };
  await tick(); render(); await flush();
  assert.equal(alerts.length, 1);
  assert.match(alerts[0][1], /Bay 3[\s\S]*next driver/);
  alerts[0][2][0].onPress();
  assert.deepEqual(acknowledgements, ['/roaming/queue/missed/23']);
});
