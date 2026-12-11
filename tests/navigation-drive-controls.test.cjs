const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const jsx = (type, props) => ({ type, props });
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts', {});
const model = load('src/models/NavigationGuidance.ts', { './RouteProgress': progress });
const ui = { react: {}, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': {
  View: 'View', Text: 'Text', TouchableOpacity: 'Button', ActivityIndicator: 'Spinner',
  StyleSheet: { create: styles => styles, flatten: style => style }, Dimensions: { get: () => ({ width: 393 }) },
}, '@expo/vector-icons': { MaterialIcons: 'Icon' } };
const controls = load('src/components/NavigationDriveControls.tsx', { ...ui, '../models/NavigationGuidance': model });
const navigation = { loading: false, error: '', offRoute: false, rerouting: false, remaining: 1500, remainingSeconds: 120,
  upcomingTurn: { instruction: 'Turn left onto Jalan Test', distance: 200, icon: 'turn-left' } };
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
const text = node => node == null || node === false ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(text).join(' ') : text(node.props?.children);

test('drive controls show the supplied maneuver, distance and time with working stop controls', () => {
  const banner = controls.NavigationTurnBanner({ navigation });
  assert.match(text(banner), /In 200 m/); assert.match(text(banner), /Turn left onto Jalan Test/);
  assert.equal(banner.props.style.backgroundColor, '#006653');
  let stopped = 0;
  const bar = controls.NavigationArrivalBar({ navigation, onStop: () => stopped++, onRetry() {} });
  assert.match(text(bar), /2 min/); assert.match(text(bar), /1.5 km/); assert.match(text(bar), /traffic may change/);
  nodes(bar).find(node => node.props?.accessibilityLabel === 'Stop navigation').props.onPress(); assert.equal(stopped, 1);
});

test('rerouting and GPS failures replace obsolete maneuvers and ETA while Stop remains available', () => {
  for (const change of [{ rerouting: true }, { offRoute: true }, { loading: true }, { error: 'GPS unavailable' }]) {
    const state = { ...navigation, ...change };
    assert.doesNotMatch(text(controls.NavigationTurnBanner({ navigation: state })), /Turn left onto Jalan Test/);
    const bar = controls.NavigationArrivalBar({ navigation: state, onStop() {}, onRetry() {} });
    assert.doesNotMatch(text(bar), /2 min|1.5 km/);
    assert.ok(nodes(bar).some(node => node.props?.accessibilityLabel === 'Stop navigation'));
  }
  const bar = controls.NavigationArrivalBar({ navigation: { ...navigation, remaining: null, remainingSeconds: null }, onStop() {}, onRetry() {} });
  assert.match(text(bar), /Waiting for route details/); assert.doesNotMatch(text(bar), /NaN|Invalid Date/);
});

test('the custom tab bar follows the map navigation visibility option and remains available on other tabs', () => {
  const TabBar = load('src/components/BottomNavBar.tsx', { ...ui, 'react-native-svg': { default: 'Svg', Path: 'Path', __esModule: true } }).default;
  const state = { index: 1, routes: [{ key: 'home' }, { key: 'map' }] };
  assert.equal(TabBar({ state, navigation: {}, descriptors: { map: { options: { tabBarStyle: { display: 'none' } } } } }), null);
  assert.ok(TabBar({ state, navigation: {}, descriptors: { map: { options: { tabBarStyle: { display: 'flex' } } } } }));
  assert.ok(TabBar({ activeTab: 'index', onNavigate() {} }));
});
