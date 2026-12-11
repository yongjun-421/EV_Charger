const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const jsx = (type, props) => ({ type, props });
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
const flush = () => new Promise(resolve => setImmediate(resolve));
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
function harness(deferred = false) {
  const slots = [], effects = [], pending = [], pushes = [], replaces = [], saved = [], requests = [];
  let cursor = 0, effectCursor = 0, dismissed = 0;
  const partner = { id: 'partner-c', name: 'Charger C', operator: 'FYP Simulated Charging Network',
    address: 'Kuala Lumpur', latitude: 3.146464, longitude: 101.695892, is_simulated: true, stale: false };
  const local = { id: 1427, name: 'Local Demo Charger A', operator: 'FYP Local Charging Network',
    address: 'Fictional local test station near Charger C, Kuala Lumpur', latitude: '3.150464', longitude: '101.698892' };
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useMemo: fn => fn(), useEffect(fn, deps) { const i = effectCursor++, old = effects[i];
      if (!old || deps.some((value, index) => value !== old.deps[index])) { old?.cleanup?.(); effects[i] = { deps }; pending.push(() => { effects[i].cleanup = fn(); }); } },
  };
  const service = load('src/services/TripChargerService.ts', {
    '../api/client': { get: async path => { requests.push(path); return deferred ? new Promise(resolve => { requests.resolve = resolve; }) : { data: [local] }; } },
    './RoamingService': { getRoamingStations: async () => ({ data: [partner], warnings: [] }) },
  });
  const hook = load('src/viewModels/useTripChargerPicker.ts', { react, '../services/TripChargerService': service });
  const screen = load('app/(tabs)/map/search.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { ActivityIndicator: 'Spinner', Keyboard: { dismiss: () => dismissed++ }, Pressable: 'Button',
      ScrollView: 'Scroll', Text: 'Text', TextInput: 'Search', View: 'View', StyleSheet: { create: styles => styles } },
    '@react-native-async-storage/async-storage': { getItem: async () => null, setItem: async (...args) => saved.push(args), removeItem: async () => {} },
    '@expo/vector-icons': { MaterialIcons: 'Icon' }, 'expo-router': { router: { push: value => pushes.push(value), replace: value => replaces.push(value) } },
    '~/context/AuthContext': { useAuth: () => ({ user: { id: 7 }, token: 'signed-in-user' }) },
    '~/viewModels/useTripChargerPicker': hook, '~/services/TripChargerService': service,
  }).default;
  return { pushes, replaces, saved, requests, partner, get dismissed() { return dismissed; },
    render() { cursor = effectCursor = 0; const tree = screen(); for (const fn of pending.splice(0)) fn(); return tree; },
    close() { effects.forEach(effect => effect.cleanup?.()); } };
}

test('the actual Map search page finds partner Charger C rather than local Charger A and opens its partner details', async () => {
  const h = harness(); try {
    h.render(); await flush();
    nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('charger c');
    const results = nodes(h.render()).filter(node => node.props?.accessibilityLabel?.startsWith('Open '));
    assert.equal(results.length, 1); assert.equal(results[0].props.accessibilityLabel, 'Open Charger C');
    results[0].props.onPress();
    assert.equal(h.pushes[0].pathname, '/partnerCharger');
    assert.equal(JSON.parse(h.pushes[0].params.station).id, h.partner.id);
    assert.ok(h.dismissed); assert.equal(h.saved[0][0], 'charger-searches:7');
    assert.equal(h.requests.includes('/stations/search/charger c'), false, 'Map search no longer calls the local-only search endpoint');
  } finally { h.close(); }
});

test('local search results keep their station ID and Back dismisses the keyboard before returning to Map', async () => {
  const h = harness(); try {
    h.render(); await flush();
    nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('local demo charger a');
    nodes(h.render()).find(node => node.props?.accessibilityLabel === 'Open Local Demo Charger A').props.onPress();
    assert.equal(h.pushes[0].pathname, '/station'); assert.equal(h.pushes[0].params.stationId, '1427');
    nodes(h.render()).find(node => node.props?.accessibilityLabel === 'Back to map').props.onPress();
    assert.equal(h.replaces[0], '/map/map'); assert.equal(h.dismissed, 2);
  } finally { h.close(); }
});

test('loading the catalogue cannot replace the latest typed search with an older query', async () => {
  const h = harness(true); try {
    h.render();
    nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('charger a');
    nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('charger c');
    h.requests.resolve({ data: [] }); await flush();
    const results = nodes(h.render()).filter(node => node.props?.accessibilityLabel?.startsWith('Open '));
    assert.equal(results.length, 1); assert.equal(results[0].props.accessibilityLabel, 'Open Charger C');
  } finally { h.close(); }
});
