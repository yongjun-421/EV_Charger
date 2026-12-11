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
    if (name === '~/models/ChargingStart') return load('src/models/ChargingStart.ts');
    if (!(name in mocks)) throw Error(name); return mocks[name];
  } });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts');
const references = load('src/models/ChargerReference.ts');
const point = { latitude: 3, longitude: 101 };
const station = { id: 'partner-location', name: 'Simulated charger', address: 'Partner address',
  latitude: 3.001, longitude: 101, is_simulated: true, connectors: [] };
function service(local, partner) {
  return load('src/services/ArrivalChargingService.ts', {
    '../api/client': { get: async path => { assert.equal(path, '/stations'); return { data: await local() }; } },
    '../models/RouteProgress': progress,
    './RoamingService': { getRoamingStations: partner },
  });
}

test('arrival charger choices keep local and partner identities, sort by distance and exclude distant stations', async () => {
  const feature = service(async () => [
    { id: 7, name: 'Local', address: 'Local address', latitude: '3.002', longitude: '101' },
    { id: 8, name: 'Far away', latitude: '4', longitude: '101' },
  ], async () => ({ data: [station], warnings: ['Simulation catalog'] }));
  const result = await feature.getArrivalChargers(point);
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].source, 'ocpi');
  assert.equal(result.rows[0].id, station.id);
  assert.equal(result.rows[0].station, station);
  assert.equal(result.rows[1].source, 'local');
  assert.equal(result.rows[1].id, '7');
  assert.ok(result.rows[0].distance < result.rows[1].distance);
  assert.equal(result.warnings[0], 'Simulation catalog');
  assert.equal(feature.arrivalPoint('', 101), null);
  assert.equal(feature.arrivalPoint('91', '101'), null);
  assert.equal(feature.arrivalPoint(null, null), null);
  assert.equal(feature.arrivalPoint('0', '0').latitude, 0);
});

test('a catalog outage retains the other source and explains which chargers are missing', async () => {
  const feature = service(async () => { throw Error('offline'); }, async () => ({ data: [station], warnings: [] }));
  const result = await feature.getArrivalChargers(point);
  assert.equal(result.rows.length, 1);
  assert.match(result.warnings[0], /Local chargers could not be loaded/);
});

test('two unavailable catalogs show a retry error, while malformed local data cannot become a selectable charger', async () => {
  const failed = async () => { throw Error('offline'); };
  await assert.rejects(service(failed, failed).getArrivalChargers(point), /Could not load nearby chargers/);
  const malformed = service(async () => [{ id: 1, name: 'Invalid', latitude: null, longitude: null }],
    async () => ({ data: [station], warnings: [] }));
  const result = await malformed.getArrivalChargers(point);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].source, 'ocpi');
  assert.equal(result.warnings.length, 1);
});

test('arrival lists ignore late requests after leaving or switching accounts, and reload when returning', async () => {
  const slots = [], effects = [], requests = [];
  let cursor, effectCursor;
  const feature = load('src/viewModels/useArrivalChargers.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial;
        return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i];
        if (!old || deps.some((dep, j) => dep !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '../services/ArrivalChargingService': { getArrivalChargers: () => new Promise(resolve => requests.push(resolve)) },
  });
  const render = (token = 'A', focused = true) => {
    cursor = effectCursor = 0; return feature.useArrivalChargers({ ...point }, token, focused);
  };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  render(); render(); assert.equal(requests.length, 1, 'equivalent coordinates must not reload on every render');
  render('A', false);
  requests[0]({ rows: [station], warnings: [] }); await flush();
  assert.equal(render('A', false).rows.length, 0);
  render(); assert.equal(requests.length, 2);
  render('B'); assert.equal(requests.length, 3);
  requests[1]({ rows: [station], warnings: [] }); await flush();
  assert.equal(render('B').rows.length, 0);
  requests[2]({ rows: [{ id: 'current' }], warnings: [] }); await flush();
  assert.equal(render('B').rows[0].id, 'current');
  render('B').reload();
  assert.equal(render('B').rows[0].id, 'current', 'refresh must retain the selected charger instead of unmounting its controls');
  assert.equal(requests.length, 4);
  requests[3]({ rows: [{ id: 'current', updated: true }], warnings: [] }); await flush();
  assert.equal(render('B').rows[0].updated, true);
  effects.forEach(effect => effect.cleanup?.());
});

function arrivalButton(navigation, charger = null, references = {}) {
  const pushes = [];
  const jsx = (type, props) => ({ type, props });
  const screen = load('app/maproute.tsx', {
    '~/components/NavigationDriveControls': { NavigationTurnBanner: 'TurnBanner', NavigationArrivalBar: 'ArrivalBar' },
    '~/components/NavigationUserMarker': 'UserMarker',
    '~/components/ChargerMapMarker': 'Marker',
    '~/components/trip/TripEstimateSummary': 'TripEstimate',
    react: { useRef: () => ({ current: null }), useEffect() {}, useMemo: fn => fn(), useState: value => [value, () => {}] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button', ScrollView: 'Scroll',
      ActivityIndicator: 'Spinner', StyleSheet: { absoluteFillObject: {} }, Dimensions: { get: () => ({ width: 400, height: 850 }) } },
    'react-native-maps': { __esModule: true, default: 'Map', Marker: 'Marker', Polyline: 'Line' },
    '@expo/vector-icons': { MaterialIcons: 'Icon', FontAwesome5: 'Icon' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 0 }) },
    'expo-router': { router: { push: value => pushes.push(value) } },
    '~/components/Modal/PopUpModal': 'Modal',
    '~/viewModels/useInAppNavigation': { useInAppNavigation: () => ({ visible: true, active: true, canContinueCharging: true,
      confirmChargingArrival: async () => navigation.atCharger ? charger : { latitude: 4, longitude: 102 }, ...navigation }) },
    '~/viewModels/DisplayRouteViewModel': { useRouteViewModel: () => ({
      routeData: { origin: point, destination: { latitude: 4, longitude: 102 }, charger, path: [point],
        warnings: [], total_distance: 1, arrival_soc: null, ...references },
    }) },
  }).default;
  function find(node) {
    if (!node || typeof node !== 'object') return null;
    if (node.type === 'Button' && node.props.children?.props?.children === 'Continue to charging') return node;
    for (const child of [node.props?.children].flat(Infinity)) { const found = find(child); if (found) return found; }
    return null;
  }
  return { button: find(screen()), pushes };
}

test('destination arrival offers charging at the verified target and blocks a failed location check', async () => {
  const destination = arrivalButton({ arrived: true });
  assert.ok(destination.button);
  assert.equal(destination.pushes.length, 0, 'showing Destination reached cannot open charging automatically');
  await destination.button.props.onPress();
  assert.equal(destination.pushes[0].pathname, '/arrivalChargers');
  assert.equal(destination.pushes[0].params.latitude, '4');
  const stop = arrivalButton({ atCharger: true }, { latitude: 3.5, longitude: 101.5 });
  await stop.button.props.onPress();
  assert.equal(stop.pushes[0].params.latitude, '3.5');
  assert.equal(stop.pushes[0].params.longitude, '101.5');
  assert.equal(arrivalButton({ arrived: false, atCharger: false }).button, null);
  const departed = arrivalButton({ arrived: true, confirmChargingArrival: async () => null });
  await departed.button.props.onPress();
  assert.equal(departed.pushes.length, 0, 'a stale arrival button cannot bypass the location check');
});

test('arrival carries only the charger belonging to the reached destination or intermediate stop', async () => {
  const refs = { destinationCharger: { source: 'ocpi', id: 'destination' }, chargingStopReference: { source: 'local', id: '7' }, initialSoc: 50, targetSoc: 80, chargingVehicleId: 12,
    chargingEstimate: {stops:[{source:'ocpi',location_id:'destination',connector_id:'planned-connector'}]} };
  const endpoint = arrivalButton({ arrived: true }, null, refs);
  await endpoint.button.props.onPress();
  assert.equal(endpoint.pushes[0].params.chargerId, 'destination');
  assert.equal(endpoint.pushes[0].params.chargerSource, 'ocpi');
  assert.equal(endpoint.pushes[0].params.initialSoc, '50');
  assert.equal(endpoint.pushes[0].params.targetSoc, '80');
  assert.equal(endpoint.pushes[0].params.connectorId, 'planned-connector');
  assert.equal(endpoint.pushes[0].params.vehicleId, '12');
  const stop = arrivalButton({ atCharger: true }, point, refs);
  await stop.button.props.onPress();
  assert.equal(stop.pushes[0].pathname, '/station');
  assert.equal(stop.pushes[0].params.stationId, '7');
  assert.equal(stop.pushes[0].params.initialSoc, '50');
  assert.equal(stop.pushes[0].params.targetSoc, '80');
  assert.equal(stop.pushes[0].params.vehicleId, '12');
});

test('selecting a local charger opens its station, while selecting an OCPI charger opens its existing charging controls', () => {
  let selectedId = '';
  const pushes = [];
  const jsx = (type, props) => ({ type, props });
  const rows = [
    { source: 'local', id: '7', name: 'Local', address: 'Local address', distance: 20 },
    { source: 'ocpi', id: '7', name: 'Partner', address: 'Partner address', distance: 30, station },
  ];
  const screen = load('app/arrivalChargers.tsx', {
    '~/models/ChargerReference': references,
    react: { useState: () => [selectedId, value => { selectedId = value; }] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button', ScrollView: 'Scroll',
      ActivityIndicator: 'Spinner', StyleSheet: { create: value => value } },
    'react-native-gesture-handler': { GestureHandlerRootView: 'Root' },
    'expo-router': { Stack: { Screen: 'Header' }, router: { push: value => pushes.push(value) }, useLocalSearchParams: () => ({ latitude: '3', longitude: '101' }) },
    '@react-navigation/native': { useIsFocused: () => true },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '~/context/AuthContext': { useAuth: () => ({ token: 'A' }) },
    '~/services/ArrivalChargingService': { arrivalPoint: () => point },
    '~/viewModels/useArrivalChargers': { useArrivalChargers: () => ({ rows, warnings: [] }) },
    '~/components/MapProviderDetails': 'ChargingControls',
  }).default;
  function nodes(node) {
    if (!node || typeof node !== 'object') return [];
    return [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
  }
  const buttons = nodes(screen()).filter(node => node.type === 'Button');
  buttons.find(node => nodes(node).some(child => child.type === 'Text' && child.props.children === 'Local')).props.onPress();
  assert.equal(pushes[0].pathname, '/station');
  assert.equal(pushes[0].params.stationId, '7');
  buttons.find(node => nodes(node).some(child => child.type === 'Text' && child.props.children === 'Partner')).props.onPress();
  const controls = nodes(screen()).find(node => node.type === 'ChargingControls');
  assert.equal(controls.props.station, station);
  assert.equal(pushes.length, 1, 'selecting a partner must not confuse its ID with a local station or start a session');
});

test('planned provider selection matches source and ID, opens directly at charger details, and never substitutes a missing charger', () => {
  let selection = null;
  const params = { latitude: '3', longitude: '101', chargerSource: 'ocpi', chargerId: '7', initialSoc: '98', targetSoc:'100', vehicleId: '12' };
  const rows = [
    { source: 'local', id: '7', name: 'Local', address: '', distance: 10 },
    { source: 'ocpi', id: '7', name: 'Partner', address: '', distance: 20, station },
  ];
  let catalog = rows;
  const jsx = (type, props) => ({ type, props });
  const screen = load('app/arrivalChargers.tsx', {
    '~/models/ChargerReference': references,
    react: { useState: () => [selection, value => { selection = value; }] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button', ScrollView: 'Scroll', ActivityIndicator: 'Spinner', StyleSheet: { create: value => value } },
    'react-native-gesture-handler': { GestureHandlerRootView: 'Root' },
    'expo-router': { Stack: { Screen: 'Header' }, router: { push() { throw Error('Cannot automatically start or navigate to a local charger'); } }, useLocalSearchParams: () => params },
    '@react-navigation/native': { useIsFocused: () => true },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) },
    '~/context/AuthContext': { useAuth: () => ({ token: 'A' }) },
    '~/services/ArrivalChargingService': { arrivalPoint: () => point },
    '~/viewModels/useArrivalChargers': { useArrivalChargers: () => ({ rows: catalog, warnings: [], loading: false }) },
    '~/components/MapProviderDetails': 'ChargingControls',
  }).default;
  const nodes = node => !node || typeof node !== 'object' ? [] : [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
  let tree = screen();
  assert.equal(nodes(tree).find(n => n.type === 'ChargingControls').props.station, station);
  assert.equal(nodes(tree).find(n => n.type === 'ChargingControls').props.initialSoc, 98);
  assert.equal(nodes(tree).find(n => n.type === 'ChargingControls').props.targetSoc, 100);
  assert.equal(nodes(tree).find(n => n.type === 'ChargingControls').props.initialVehicleId, 12);
  assert.doesNotMatch(JSON.stringify(tree), /Your planned charger|You reached your planned location|Choose another charger/);
  selection = null;
  catalog = [rows[0]];
  tree = screen();
  assert.equal(nodes(tree).some(n => n.type === 'ChargingControls'), false, 'a local station with the same ID must never replace the selected provider');
  assert.match(JSON.stringify(tree), /planned charger could not be found/);
  params.chargerSource = 'local';
  tree = screen();
  assert.match(JSON.stringify(tree), /Your planned charger/);
  assert.equal(nodes(tree).some(n => n.type === 'ChargingControls'), false);
});

test('charger references reject malformed data while preserving separate local and provider identities', () => {
  assert.equal(references.chargerReference({ source: 'local', id: 7 }).id, '7');
  assert.equal(references.chargerReference({ source: 'ocpi', id: 'MY-SIM/HUB' }).id, 'MY-SIM/HUB');
  for (const invalid of [null, {}, { source: 'unknown', id: '7' }, { source: 'local', id: '-1' },
    { source: 'ocpi', id: {} }, { source: 'ocpi', id: '' }]) assert.equal(references.chargerReference(invalid), null);
});
