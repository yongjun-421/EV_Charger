const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require(name) {
    if (!(name in mocks)) throw Error(name); return mocks[name];
  } });
  return module.exports;
}
const partner = { id: '1', name: 'Partner Hub', operator: 'Provider', address: 'Road', latitude: 3.1, longitude: 101.6,
  is_simulated: true, stale: true };
const local = { id: 1, name: 'Local station', address: 'Road', latitude: '3.2', longitude: '101.7' };
function service(localResponse, partnerResponse) {
  return load('src/services/TripChargerService.ts', {
    '../api/client': { get: async path => { assert.equal(path, '/stations'); return { data: await localResponse() }; } },
    './RoamingService': { getRoamingStations: partnerResponse },
  });
}
test('destination catalog includes local and provider chargers with separate identities and exact coordinates', async () => {
  const result = await service(async () => [local], async () => ({ data: [partner], warnings: [] })).getTripChargers();
  assert.equal(result.chargers.length, 2);
  assert.equal(result.chargers[0].source, 'local');
  assert.equal(result.chargers[1].source, 'ocpi');
  assert.equal(result.chargers[0].latitude, 3.2);
  assert.equal(result.chargers[1].longitude, partner.longitude);
  assert.equal(result.chargers[1].simulated, true);
  assert.equal(result.chargers[1].stale, true);
});
test('partial failures expose available chargers and retry warnings; total failures do not invent pins', async () => {
  const fail = async () => { throw Error('offline'); };
  let result = await service(fail, async () => ({ data: [partner], warnings: [] })).getTripChargers();
  assert.equal(result.chargers.length, 1); assert.match(result.warnings[0], /Local chargers/);
  result = await service(async () => [local], fail).getTripChargers();
  assert.equal(result.chargers.length, 1); assert.match(result.warnings[0], /Provider chargers/);
  await assert.rejects(service(fail, fail).getTripChargers(), /Could not load/);
  await assert.rejects(service(async () => [{ ...local, latitude: '' }], fail).getTripChargers(), /Could not load/);
});

test('picker rejects late catalog results after closing or changing accounts and clears a removed selection on refresh', async () => {
  const slots = [], effects = [], requests = [];
  let cursor, effectCursor;
  const hook = load('src/viewModels/useTripChargerPicker.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, j) => d !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '../services/TripChargerService': { getTripChargers: () => new Promise(resolve => requests.push(resolve)) },
  });
  const render = (token = 'A') => { cursor = effectCursor = 0; return hook.useTripChargerPicker(token); };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const row = { ...partner, source: 'ocpi' };
  render(); render('B');
  requests[0]({ chargers: [row], warnings: [] }); await flush();
  assert.equal(render('B').chargers.length, 0);
  requests[1]({ chargers: [row], warnings: [] }); await flush();
  render('B').select(row);
  assert.equal(render('B').selected.id, '1');
  render('B').reload(); render('B'); render('B');
  assert.equal(render('B').selected, null);
  requests[2]({ chargers: [], warnings: [] }); await flush();
  assert.equal(render('B').chargers.length, 0);
  render('B').reload(); render('B');
  effects.forEach(effect => effect.cleanup?.());
  requests[3]({ chargers: [row], warnings: [] }); await flush();
  assert.equal(render('B').chargers.length, 0);
});

test('tapping a map pin previews a charger; only Use as destination confirms and Cancel stays reversible', () => {
  const row = { ...partner, source: 'ocpi', simulated: true, stale: true };
  let selected = null, confirmed = null, closed = 0;
  const jsx = (type, props) => ({ type, props });
  const component = load('src/components/trip/TripChargerPicker.tsx', {
    react: { useRef: () => ({ current: null }), useState: value => [value, () => {}], useEffect() {}, useMemo: fn => fn() },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TextInput: 'Search', FlatList: 'Results', Keyboard: { dismiss() {} }, Modal: 'Modal', ScrollView: 'ScrollView', TouchableOpacity: 'Button', ActivityIndicator: 'Loading', StyleSheet: { create: x => x } },
    'react-native-maps': { __esModule: true, default: 'Map', Marker: 'Marker', PROVIDER_GOOGLE: 'google' },
    '@expo/vector-icons': { MaterialIcons: 'Icon' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    '../../viewModels/useTripChargerPicker': { useTripChargerPicker: () => ({ chargers: [row], selected, warnings: [], loading: false,
      select: value => { selected = value; }, reload() {} }) },
    '../ChargerMapMarker': 'Marker',
    '../NavigationUserMarker': 'UserMarker',
    '../../viewModels/useInAppNavigation': { useInAppNavigation: () => ({ visible: true, fix: null }) },
    '../../services/TripChargerService': load('src/services/TripChargerService.ts', { '../api/client': {}, './RoamingService': {} }),
  }).default;
  const render = () => component({ token: 'A', onClose: () => closed++, onSelect: value => { confirmed = value; } });
  const nodes = node => Array.isArray(node) ? node.flatMap(nodes) : node?.props ? [node, ...nodes(node.props.children)] : [];
  let tree = render();
  nodes(tree).find(node => node.type === 'Marker').props.onPress();
  assert.equal(confirmed, null);
  tree = render();
  nodes(tree).find(node => node.type === 'Button' && JSON.stringify(node.props.children).includes('Use as destination')).props.onPress();
  assert.equal(confirmed, row);
  tree.props.onRequestClose();
  assert.equal(closed, 1);
});
