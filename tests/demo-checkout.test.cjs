const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness(balance = 20) {
  const slots = [], effects = [], reads = [], bills = [], payments = [], alerts = [], timers = new Map(), delays = [], navigations = [];
  let cursor, effectCursor, focusFn, cleanupFocus, nextTimer = 0;
  const react = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((v, j) => v !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    useCallback(fn, deps) { const i = cursor++; if (!(i in slots) || deps.some((v, j) => v !== slots[i].deps[j])) slots[i] = { fn, deps }; return slots[i].fn; },
  };
  const request = list => new Promise((resolve, reject) => list.push({ resolve, reject }));
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/demoCheckout.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React },
  }).outputText, { module, exports: module.exports, setTimeout(fn, ms) { delays.push(ms); timers.set(++nextTimer, fn); return nextTimer; }, clearTimeout: id => timers.delete(id), require(name) {
    if (name === 'react') return react;
    if (name === 'react-native') return { ActivityIndicator: 'Spinner', Alert: { alert: (...args) => alerts.push(args) }, ScrollView: 'Scroll', Text: 'Text', TouchableOpacity: 'Button', View: 'View', StyleSheet: { create: value => value } };
    if (name === 'expo-router') return { Stack: { Screen: 'Screen' }, router: { replace: path => navigations.push(path), push: path => navigations.push(path) },
      useLocalSearchParams: () => ({ id: 'demo-1' }), useFocusEffect(fn) { if (fn !== focusFn) { cleanupFocus?.(); focusFn = fn; cleanupFocus = fn(); } } };
    if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ bottom: 0 }) };
    if (name === '~/context/AuthContext') return { useAuth: () => ({ token: 'member-A' }) };
    if (name === '~/services/RoamingSessionService') return { getDemoSession: () => request(reads), getDemoBill: () => request(bills), payDemoBill: () => request(payments), sessionError: () => 'Request failed', isBillPaid: b => b.payment?.status === 'paid' || !!b.demo_paid_at };
    if (name === '~/services/WalletPaymentService') return { getWalletBalance: async () => ({ balance, currency: 'MYR', status: 'active' }) };
    throw Error(name);
  } });
  const Content = module.exports.default().type;
  return { reads, bills, payments, alerts, timers, delays, navigations, render() { cursor = effectCursor = 0; return Content(); },
    tick() { const [id, fn] = timers.entries().next().value; timers.delete(id); fn(); }, close() { cleanupFocus?.(); effects.forEach(e => e.cleanup?.()); } };
}
const session = status => ({ id: 'demo-1', status, station: 'Charger C', connector: 'CCS2', kwh: 1, warning: null });
const bill = () => ({ status: 'ready', data: { record_id: 'cdr-1', total: 1.06, subtotal: 1, tax: 0.06, demo_paid_at: null, lines: [] } });
const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...tree.children.flatMap(nodes)];
const text = tree => tree == null || tree === false ? '' : typeof tree !== 'object' ? String(tree) : Array.isArray(tree) ? tree.map(text).join('') : text(tree.children);
const button = (tree, label) => nodes(tree).find(node => node.type === 'Button' && text(node) === label);
test('checkout waits for stop confirmation, then bills and confirms payment without ongoing-session controls', async () => {
  const h = harness(); h.render(); h.reads[0].resolve(session('pending_stop')); await flush();
  assert.equal(h.bills.length, 0); assert.match(text(h.render()), /Waiting for the provider to confirm stopping/);
  assert.equal(h.delays[0], 1000);
  assert.equal(button(h.render(), 'Stop charging'), undefined);
  h.tick(); h.reads[1].resolve(session('completed')); await flush(); h.bills[0].resolve(bill()); await flush();
  button(h.render(), 'Pay with wallet').props.onPress();
  const confirm = h.alerts[0][2].find(item => item.text === 'Confirm payment');
  void confirm.onPress(); void confirm.onPress(); assert.equal(h.payments.length, 1);
  h.payments[0].resolve({ ...bill(), data: { ...bill().data, payment: { status: 'paid', method: 'wallet', reference: 'OCPI-test', paid_at: '2026-11-18T14:00:00Z' } } }); await flush();
  assert.equal(button(h.render(), 'Pay with wallet'), undefined);
  assert.match(text(h.render()), /Payment reference: OCPI-test/);
  button(h.render(), 'Back to Home').props.onPress(); assert.equal(h.navigations[0], '/(tabs)'); h.close();
});
test('checkout never fetches a final bill for active charging and ignores late work after leaving', async () => {
  const h = harness(); h.render(); h.reads[0].resolve(session('active')); await flush();
  assert.equal(h.bills.length, 0); assert.equal(h.timers.size, 0); assert.ok(button(h.render(), 'Back to Home'));
  h.close(); const other = harness(); other.render(); other.close(); other.reads[0].resolve(session('completed')); await flush();
  assert.equal(other.bills.length, 0); assert.equal(other.timers.size, 0);
});
test('an immediately completed demo stop shows the bill and payment button without a polling delay', async () => {
  const h = harness(); h.render(); h.reads[0].resolve(session('completed')); await flush();
  assert.equal(h.bills.length, 1); assert.equal(h.timers.size, 0);
  h.bills[0].resolve(bill()); await flush();
  assert.ok(button(h.render(), 'Pay with wallet')); assert.equal(h.delays.length, 0); h.close();
});

test('insufficient wallet funds cannot submit payment and a failure never shows a receipt', async () => {
  const h = harness(0); h.render(); h.reads[0].resolve(session('completed')); await flush(); h.bills[0].resolve(bill()); await flush();
  button(h.render(), 'Pay with wallet').props.onPress(); assert.equal(h.alerts.length, 0); assert.equal(h.payments.length, 0);
  assert.match(text(h.render()), /Insufficient wallet balance/); assert.ok(button(h.render(), 'Top up wallet')); h.close();
  const f = harness(); f.render(); f.reads[0].resolve(session('completed')); await flush(); f.bills[0].resolve(bill()); await flush();
  button(f.render(), 'Pay with wallet').props.onPress(); void f.alerts[0][2].find(item => item.text === 'Confirm payment').onPress();
  f.payments[0].reject(Error('unavailable')); await flush(); assert.ok(button(f.render(), 'Pay with wallet')); assert.doesNotMatch(text(f.render()), /Paid with wallet/); f.close();
});

test('leaving checkout invalidates a previously opened payment confirmation', async () => {
  const h = harness(); h.render(); h.reads[0].resolve(session('completed')); await flush(); h.bills[0].resolve(bill()); await flush();
  button(h.render(), 'Pay with wallet').props.onPress(); h.close();
  await h.alerts[0][2].find(item => item.text === 'Confirm payment').onPress(); assert.equal(h.payments.length, 0);
});
