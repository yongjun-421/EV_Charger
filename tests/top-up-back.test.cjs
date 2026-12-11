const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness() {
  const slots = [], effects = [], cancellations = [], dispatched = [];
  let cursor = 0, effectCursor = 0, prevent, canGoBack = true;
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => slots[i] = typeof value === 'function' ? value(slots[i]) : value]; },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((v, j) => old.deps[j] !== v)) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
  };
  const state = { pending: { id: 'top-up-1', amount: 20 }, receipt: null, loading: false, busy: false, ready: true,
    error: '', notice: '', pay() {}, reload() {}, cancelBeforeLeaving: () => new Promise(resolve => cancellations.push(resolve)) };
  const navigation = { canGoBack: () => canGoBack, dispatch: action => dispatched.push(action) };
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/topup.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText, { module, exports: module.exports, require(name) {
    if (name === 'react') return react;
    if (name === 'react-native') return { ActivityIndicator: 'Spinner', ScrollView: 'Scroll', Text: 'Text', TextInput: 'Input', TouchableOpacity: 'Button', StyleSheet: { create: value => value } };
    if (name === 'expo-router') return { Stack: { Screen: 'Screen' }, useNavigation: () => navigation,
      router: { back: () => prevent({ data: { action: { type: 'GO_BACK' } } }), replace: path => prevent({ data: { action: { type: 'REPLACE', payload: path } } }) } };
    if (name === '@react-navigation/native') return { usePreventRemove: (enabled, callback) => { assert.equal(enabled, true); prevent = callback; } };
    if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ bottom: 0 }) };
    if (name === '~/context/AuthContext') return { useAuth: () => ({ user: { id: 42 }, token: 'member-A' }) };
    if (name === '~/viewModels/useWalletTopUp') return { useWalletTopUp: () => state };
    throw Error(name);
  } });
  const Content = module.exports.default().type;
  return { state, cancellations, dispatched, render() { cursor = effectCursor = 0; return Content({ memberId: 42 }); },
    back: type => prevent({ data: { action: { type } } }), canGoBack: value => canGoBack = value, close: () => effects.forEach(effect => effect.cleanup?.()) };
}
const text = node => node == null || node === false ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(text).join('') : text(node.children);
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...node.children.flatMap(nodes)];
const button = (tree, label) => nodes(tree).find(n => n.type === 'Button' && text(n) === label);

test('top-up removes manual recheck/cancel buttons and page Back cancels before navigating', async () => {
  const h = harness(); const screen = h.render();
  assert.equal(button(screen, 'Recheck payment'), undefined); assert.equal(button(screen, 'Cancel unfinished top-up'), undefined);
  button(screen, 'Back').props.onPress(); assert.equal(h.cancellations.length, 1); assert.equal(h.dispatched.length, 0);
  h.back('HARDWARE_BACK'); assert.equal(h.cancellations.length, 1);
  h.cancellations[0](true); await flush(); assert.equal(h.dispatched.length, 1); assert.equal(h.dispatched[0].type, 'GO_BACK'); h.close();
});

test('header and Android back share cancellation, and an unresolved payment stays on screen', async () => {
  for (const type of ['HEADER_BACK', 'HARDWARE_BACK']) {
    const h = harness(); h.render(); h.back(type); h.cancellations[0](false); await flush(); assert.equal(h.dispatched.length, 0);
    h.back(type); h.cancellations[1](true); await flush(); assert.equal(h.dispatched[0].type, type); h.close();
  }
});

test('late cancellation cannot navigate after leaving the account, and a direct link can return to Wallet', async () => {
  const h = harness(); h.render(); h.back('GO_BACK'); h.close(); h.cancellations[0](true); await flush(); assert.equal(h.dispatched.length, 0);
  const direct = harness(); direct.canGoBack(false); const tree = direct.render(); button(tree, 'Back').props.onPress();
  direct.cancellations[0](true); await flush(); assert.equal(direct.dispatched[0].type, 'REPLACE'); assert.equal(direct.dispatched[0].payload, '/wallet'); direct.close();
});

test('verified top-up resets amount to zero once without erasing the next entered amount', () => {
  const h = harness(); h.state.pending = null;
  let screen = h.render(); nodes(screen).find(n => n.type === 'Input').props.onChangeText('75');
  h.state.receipt = { id: 'completed-1', status: 'succeeded', amount: 20, reference: 'pi_one', verified_at: '2026-11-18T00:00:00Z' };
  h.render(); screen = h.render(); assert.equal(nodes(screen).find(n => n.type === 'Input').props.value, '0');
  nodes(screen).find(n => n.type === 'Input').props.onChangeText('30'); screen = h.render();
  assert.equal(nodes(screen).find(n => n.type === 'Input').props.value, '30');
  h.state.receipt = { ...h.state.receipt, id: 'completed-2' }; h.render();
  assert.equal(nodes(h.render()).find(n => n.type === 'Input').props.value, '0'); h.close();
});
