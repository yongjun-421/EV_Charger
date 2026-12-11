const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const flush = () => new Promise(resolve => setImmediate(resolve));
const id = '12345678-1234-4234-9234-123456789abc';
const row = (change = {}) => ({ id, amount: 20, currency: 'MYR', status: 'pending', client_secret: 'pi_test_secret_test', reference: null, verified_at: null, ...change });
const success = () => row({ status: 'succeeded', client_secret: null, reference: 'pi_verified', verified_at: '2026-11-18T00:00:00Z' });
function service(client, key = 'pk_test_fixture') {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/services/WalletPaymentService.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, process: { env: { EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY: key } }, require: () => client });
  return module.exports;
}
test('wallet reads reject invalid balances and top-up results require a verified reference', async () => {
  const api = service({ get: async () => ({ data: { data: { balance: '13.64', currency: 'MYR', status: 'active' } } }) });
  assert.equal((await api.getWalletBalance()).balance, 13.64); assert.equal(api.parseTopUp(success()).status, 'succeeded');
  for (const change of [{ amount: -1 }, { amount: 20.001 }, { currency: 'USD' }, { status: 'paid' }, { status: 'succeeded' }, { id: 'other' }])
    assert.throws(() => api.parseTopUp(row(change)), /verified/);
  assert.throws(() => service({}, 'pk_live_disallowed').requireStripeTestKey(), /not configured/);
});

test('legacy Active wallet status permits checkout while frozen status remains blocked', async () => {
  const make = status => service({ get: async () => ({ data: { data: { balance: '20.00', currency: 'MYR', status } } }) });
  assert.equal((await make('Active').getWalletBalance()).status, 'active');
  assert.equal((await make('active').getWalletBalance()).status, 'active');
  assert.equal((await make('Frozen').getWalletBalance()).status, 'frozen');
});
test('requests preserve top-up identity and cannot accept another amount or another receipt', async () => {
  const calls = [];
  const api = service({ post: async (...args) => { calls.push(args); return { data: { data: row() } }; } });
  await api.createTopUp(id, 20); assert.equal(calls[0][1].request_id, id); assert.equal(calls[0][1].amount, 20);
  await assert.rejects(api.createTopUp(id, 30), /amount/); await assert.rejects(api.checkTopUp('other'), /does not match/);
});

test('saved-card context must include both the customer and its session secret', () => {
  const api = service({});
  assert.throws(() => api.parseTopUp(row({ customer_id: 'cus_saved' })), /verified/);
  assert.throws(() => api.parseTopUp(row({ customer_id: 'cus_saved', customer_session_client_secret: 'wrong' })), /verified/);
  assert.equal(api.parseTopUp(row({ customer_id: 'cus_saved', customer_session_client_secret: 'cuss_saved_secret_test' })).customer_id, 'cus_saved');
});
function harness(storage = new Map()) {
  const slots = [], requests = [], sheets = [], pendingReads = [];
  let cursor = 0, focusFn, cleanup, configured = true;
  const request = (kind, values = {}) => new Promise((resolve, reject) => requests.push({ kind, ...values, resolve, reject }));
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], next => slots[i] = typeof next === 'function' ? next(slots[i]) : next]; },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useCallback(fn, deps) { const i = cursor++; if (!(i in slots) || deps.some((v, j) => slots[i].deps[j] !== v)) slots[i] = { deps, fn }; return slots[i].fn; },
  };
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/viewModels/useWalletTopUp.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) {
    if (name === 'react') return react;
    if (name === 'expo-router') return { useFocusEffect(fn) { if (fn !== focusFn) { cleanup?.(); focusFn = fn; cleanup = fn(); } } };
    if (name === '@react-native-async-storage/async-storage') return { getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => storage.set(key, value), removeItem: async key => storage.delete(key) };
    if (name === '@stripe/stripe-react-native') return { useStripe: () => ({ initPaymentSheet: args => new Promise(resolve => sheets.push({ kind: 'init', args, resolve })),
      presentPaymentSheet: () => new Promise(resolve => sheets.push({ kind: 'present', resolve })) }) };
    if (name === '../services/WalletPaymentService') return { pendingTopUp: () => new Promise(resolve => pendingReads.push(resolve)),
      createTopUp: (id, amount) => request('create', { id, amount }), checkTopUp: (id, cancel) => request(cancel ? 'cancel' : 'check', { id }),
      requireStripeTestKey: () => { if (!configured) throw Error('Stripe not configured'); }, walletPaymentError: e => e.message };
    throw Error(name);
  } });
  return { requests, sheets, pendingReads, storage, render() { cursor = 0; return module.exports.useWalletTopUp(42); },
    configured: value => configured = value, close() { cleanup?.(); }, refocus() { cleanup?.(); cleanup = focusFn(); } };
}
async function ready(h) { h.render(); h.pendingReads[0](null); await flush(); return h.render(); }
test('top-up waits for server verification despite native success and prevents double submission', async () => {
  const h = harness(); const state = await ready(h);
  void state.pay(20); void state.pay(20); await flush(); assert.equal(h.requests.length, 1);
  const own = h.requests[0].id; const pending = row({ id: own });
  h.requests[0].resolve(pending); await flush(); assert.equal(h.sheets.length, 1);
  h.sheets[0].resolve({}); await flush(); h.sheets[1].resolve({}); await flush();
  assert.equal(h.requests[1].kind, 'check'); assert.equal(h.render().receipt, null);
  h.requests[1].resolve(pending); await flush(); assert.equal(h.render().receipt, null); assert.equal(h.render().pending.id, own);
  void h.render().recheck(); h.requests[2].resolve({ ...success(), id: own }); await flush();
  assert.equal(h.render().receipt.status, 'succeeded'); assert.equal(h.render().pending, null); assert.equal(h.storage.size, 0); h.close();
});
test('reopening recovers an existing paid top-up instead of creating another payment', async () => {
  const h = harness(); h.render(); h.pendingReads[0](row()); await flush();
  assert.equal(h.requests[0].kind, 'check'); h.requests[0].resolve(success()); await flush();
  assert.equal(h.render().receipt.reference, 'pi_verified'); assert.equal(h.requests.filter(r => r.kind === 'create').length, 0); h.close();
});

test('native payment sheet receives the verified saved-card customer context', async () => {
  const h = harness(); await ready(h); void h.render().pay(20); await flush(); const own = h.requests[0].id;
  h.requests[0].resolve(row({ id: own, customer_id: 'cus_saved', customer_session_client_secret: 'cuss_saved_secret_test' })); await flush();
  assert.equal(h.sheets[0].args.customerId, 'cus_saved');
  assert.equal(h.sheets[0].args.customerSessionClientSecret, 'cuss_saved_secret_test');
  h.sheets[0].resolve({}); await flush(); h.sheets[1].resolve({}); await flush();
  h.requests[1].resolve({ ...success(), id: own }); await flush(); assert.equal(h.render().receipt.status, 'succeeded'); h.close();
});
test('an interrupted request reuses its saved ID and cancellation cannot invent success', async () => {
  const h = harness(); const initial = await ready(h); void initial.pay(20); await flush(); const own = h.requests[0].id;
  h.requests[0].reject(Error('Timeout')); await flush(); assert.equal(h.render().pending.id, own);
  void h.render().pay(50); await flush(); assert.equal(h.requests[1].id, own); assert.equal(h.requests[1].amount, 20);
  h.requests[1].resolve(row({ id: own })); await flush(); h.sheets[0].resolve({}); await flush();
  h.sheets[1].resolve({ error: { code: 'Canceled' } }); await flush(); h.requests[2].resolve(row({ id: own })); await flush();
  assert.equal(h.render().receipt, null); void h.render().cancel(); assert.equal(h.requests[3].kind, 'cancel');
  h.requests[3].resolve(row({ id: own, status: 'cancelled', client_secret: null })); await flush();
  assert.equal(h.render().pending, null); assert.equal(h.render().receipt, null); h.close();
});
test('missing configuration and stale callbacks cannot open Stripe or confirm another screen', async () => {
  const h = harness(); await ready(h); h.configured(false); await h.render().pay(20); assert.equal(h.requests.length, 0);
  assert.match(h.render().error, /configured/); h.configured(true); void h.render().pay(20); await flush();
  const own = h.requests[0].id; h.close(); h.requests[0].resolve(row({ id: own })); await flush(); assert.equal(h.sheets.length, 0);
});

test('Back cancels the existing request, retains uncertain payments, and allows leaving only after resolution', async () => {
  const h = harness(); await ready(h);
  assert.equal(await h.render().cancelBeforeLeaving(), true); assert.equal(h.requests.length, 0);
  void h.render().pay(20); await flush(); const own = h.requests[0].id;
  h.requests[0].reject(Error('Timeout')); await flush();
  let leaving = h.render().cancelBeforeLeaving(); assert.equal(h.requests[1].kind, 'cancel'); assert.equal(h.requests[1].id, own);
  h.requests[1].reject(Error('Offline')); assert.equal(await leaving, false); assert.equal(h.render().pending.id, own);
  leaving = h.render().cancelBeforeLeaving(); h.requests[2].resolve(row({ id: own }));
  assert.equal(await leaving, false); assert.match(h.render().error, /still processing/);
  leaving = h.render().cancelBeforeLeaving(); h.requests[3].resolve(row({ id: own, status: 'cancelled', client_secret: null }));
  assert.equal(await leaving, true); assert.equal(h.render().pending, null); assert.equal(h.storage.size, 0);
  assert.equal(h.requests.filter(r => r.kind === 'create').length, 1); h.close();
});

test('Back preserves an already completed payment and clears a request that never reached the server', async () => {
  const h = harness(); await ready(h); void h.render().pay(20); await flush(); const own = h.requests[0].id;
  h.requests[0].reject(Error('Timeout')); await flush();
  const leave = h.render().cancelBeforeLeaving(); h.requests[1].resolve({ ...success(), id: own });
  assert.equal(await leave, true); assert.equal(h.render().receipt.reference, 'pi_verified'); h.close();
  const other = harness(); await ready(other); void other.render().pay(20); await flush(); other.requests[0].reject(Error('No connection')); await flush();
  const clear = other.render().cancelBeforeLeaving(); other.requests[1].reject({ response: { status: 404 } });
  assert.equal(await clear, true); assert.equal(other.render().pending, null); other.close();
});
