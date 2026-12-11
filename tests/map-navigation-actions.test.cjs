const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require(name) { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const jsx = (type, props) => ({ type, props });
const base = { 'react/jsx-runtime': { jsx, jsxs: jsx },
  'react-native': { View: 'View', Text: 'Text', ActivityIndicator: 'Spinner', TouchableOpacity: 'Button', StyleSheet: { create: value => value },
    Dimensions: { get: () => ({ width: 393, height: 800 }) } },
  '@gorhom/bottom-sheet': { default: 'Sheet', BottomSheetScrollView: 'InfoScroll', BottomSheetFooter: 'Footer', TouchableOpacity: 'Button', __esModule: true },
  '@expo/vector-icons': { FontAwesome5: 'Icon', MaterialIcons: 'Icon' },
};
const actions = load('src/components/MapNavigationActions.tsx', { ...base, react: {} });
const controls = load('src/components/NavigationDriveControls.tsx', { ...base, react: {},
  '../models/NavigationGuidance': { formatTravelTime: () => '2 min', formatTurnDistance: () => 'In 200 m' } });
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
function expand(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(expand);
  if (typeof node.type === 'function') return expand(node.type(node.props));
  return { ...node, props: { ...node.props, children: expand(node.props?.children) } };
}

test('navigation card actions start, show loading, and remain stoppable while GPS is pending', () => {
  let started = 0, stopped = 0;
  const render = options => expand(actions.default({ active: false, busy: false, canStart: true,
    onStart: () => started++, onStop: () => stopped++, ...options }));
  const button = render({});
  assert.equal(button.props.accessibilityLabel, 'Start navigation');
  assert.equal(button.props.style.backgroundColor, '#4CAF50');
  button.props.onPress(); assert.equal(started, 1);
  for (const options of [{ canStart: false }, { busy: true }]) {
    const disabled = render(options); assert.equal(disabled.props.disabled, true);
    assert.equal(disabled.props.style.backgroundColor, '#4CAF50'); assert.equal(disabled.props.style.opacity, undefined);
    disabled.props.onPress(); assert.equal(started, 1);
  }
  const stop = render({ active: true, busy: true, canStart: false });
  assert.equal(stop.props.accessibilityLabel, 'Stop navigation'); assert.equal(stop.props.disabled, false);
  stop.props.onPress(); assert.equal(stopped, 1);
});

function mapHarness(navigating = true, ready = true, active = false, gpsLoading = false, arrived = false, charger = null) {
  let stateIndex = 0, starts = 0, stops = 0; const exits = [], pushes = [], routes = [];
  const navigation = { visible: true, active, arrived, locating: false, fix: null, heading: null, onMapReady() {},
    remainingSeconds: 120, remaining: 1500, upcomingTurn: { instruction: 'Turn left onto Jalan Test', distance: 200, icon: 'turn-left' },
    start: () => starts++, stop: () => stops++ };
  navigation.canContinueCharging = true;
  navigation.confirmChargingArrival = async () => ({ latitude: 3.2, longitude: 101.2 });
  const map = load('app/(tabs)/map/map.tsx', {
    ...base, react: { useState: initial => [stateIndex++ === 4 ? gpsLoading : initial, () => {}],
      useRef: value => ({ current: value }), useMemo: fn => fn(), useEffect() {}, useCallback: fn => fn },
    'react-native-maps': { default: 'Map', Marker: 'Marker', Polyline: 'Line', PROVIDER_GOOGLE: 'google', __esModule: true },
    'expo-location': {}, '~/components/TextField': 'Search',
    'react-native-gesture-handler': { GestureHandlerRootView: 'Root', Pressable: 'Button' },
    'expo-router': { Tabs: { Screen: 'TabOptions' }, router: { setParams: value => exits.push(value), push: value => pushes.push(value) }, useLocalSearchParams: () => navigating ? { stationLatitude: '3.2', stationLongitude: '101.2',
      ...(charger ? { chargerSource: charger.source, chargerId: charger.id } : {}) } : {} },
    '~/components/LocalMapDetails': 'LocalDetails', '~/components/MapProviderDetails': 'PartnerDetails',
    '~/services/RoamingService': { filterRoamingStations: () => [] }, '~/api/client': {},
    '~/viewModels/useInAppNavigation': { useInAppNavigation: route => { routes.push(route); return navigation; } },
    '~/viewModels/useMapDirections': { useMapDirections: () => ({ loading: !ready, error: '',
      directions: ready ? { path: [{ latitude: 3, longitude: 101 }, { latitude: 3.2, longitude: 101.2 }] } : null }) },
    '~/context/AuthContext': { useAuth: () => ({ token: 'member' }) },
    '~/components/NavigationDriveControls': controls, '~/components/MapNavigationActions': actions,
    '~/components/NavigationUserMarker': 'UserMarker',
    '~/components/ChargerMapMarker': 'Marker',
    '~/models/ChargerReference': load('src/models/ChargerReference.ts', {}),
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom: 24 }) },
  }).default;
  return { tree: expand(map()), exits, pushes, routes, get starts() { return starts; }, get stops() { return stops; } };
}

test('active navigation uses a top turn banner and compact arrival bar with the preview sheet closed', () => {
  for (const active of [false, true]) {
  const h = mapHarness(true, true, active), sheet = nodes(h.tree).find(node => node.type === 'Sheet');
  assert.equal(sheet.props.snapPoints[0], '40%');
  assert.equal(sheet.props.enablePanDownToClose, false);
  assert.equal(sheet.props.enableOverDrag, false);
  assert.equal(sheet.props.footerComponent, undefined);
  const scroll = nodes(sheet).find(node => node.type === 'InfoScroll');
  const contents = nodes(scroll);
  const label = active ? 'Stop navigation' : 'Start navigation';
  const actionIndex = contents.findIndex(node => node.props?.accessibilityLabel === label);
  const headingIndex = contents.findIndex(node => node.type === 'Text' && node.props.children === (active ? 'Navigating to charging station' : 'Route ready'));
  assert.ok(actionIndex > headingIndex, 'preview and arrival keep their controls in the sheet');
  assert.equal(contents.some(node => node.type === 'Guidance'), false, 'directions are not duplicated in the scrollable sheet');
  assert.equal(sheet.props.index, active ? -1 : 0);
  const tabOptions = nodes(h.tree).find(node => node.type === 'TabOptions');
  assert.equal(tabOptions.props.options.tabBarStyle.display, active ? 'none' : 'flex');
  if (active) {
    const overlay = nodes(h.tree).find(node => node.props?.accessibilityLabel === 'Current route directions');
    assert.equal(overlay.props.style.top, 36);
    assert.ok(!nodes(sheet).includes(overlay), 'scrolling the lower sheet cannot hide route instructions');
    const bar = nodes(h.tree).find(node => node.props?.accessibilityLabel === 'Navigation arrival information');
    assert.equal(bar.props.style.bottom, 36);
    nodes(bar).find(node => node.props?.accessibilityLabel === 'Stop navigation').props.onPress();
    assert.equal(h.stops, 1);
    assert.equal(nodes(h.tree).some(node => node.props?.accessibilityLabel === 'Back to charging map'), false);
  }
  assert.ok(scroll.props.contentContainerStyle.paddingBottom >= 120, 'the last route details can scroll clear of the bottom navigation');
  if (!active) { contents[actionIndex].props.onPress(); assert.equal(h.starts, 1); }
  const recenter = nodes(h.tree).find(node => node.props?.accessibilityLabel === 'Recenter on my current location');
  assert.equal(recenter.props.style.top, active ? 212 : 36); assert.equal(recenter.props.style.bottom, undefined);
  const map = nodes(h.tree).find(node => node.type === 'Map');
  if (active) {
    assert.equal(map.props.mapPadding.bottom, 164);
    assert.equal(map.props.mapPadding.top, 208, 'the camera allows room for the top directions');
    assert.equal(map.props.userInterfaceStyle, 'light');
    assert.equal(map.props.customMapStyle, undefined);
  }
  else assert.equal(map.props.mapPadding, undefined);
  if (!active) {
    nodes(h.tree).find(node => node.props?.accessibilityLabel === 'Back to charging map').props.onPress();
    assert.equal(h.exits[0].stationLatitude, ''); assert.equal(h.exits[0].stationLongitude, '');
  }
  }
});

test('arrival restores the tabs and Continue to charging sheet instead of leaving the drive overlay open', () => {
  const h = mapHarness(true, true, true, false, true);
  assert.equal(nodes(h.tree).find(node => node.type === 'Sheet').props.index, 0);
  assert.equal(nodes(h.tree).find(node => node.type === 'TabOptions').props.options.tabBarStyle.display, 'flex');
  assert.equal(nodes(h.tree).some(node => node.props?.accessibilityLabel === 'Navigation arrival information'), false);
  assert.equal(nodes(h.tree).some(node => node.props?.accessibilityLabel === 'Stop navigation'), false);
  assert.ok(nodes(h.tree).some(node => node.type === 'Text' && node.props.children === 'Continue to charging'));
});

test('Continue to charging opens the selected destination and uses the 100 m charger arrival radius', async () => {
  for (const charger of [{ source: 'local', id: '1427' }, { source: 'ocpi', id: 'partner-c' }]) {
    const h = mapHarness(true, true, true, false, true, charger);
    assert.equal(h.routes[0].arrivalRadiusMetres, 100);
    assert.equal(h.pushes.length, 0, 'arrival waits for the user to press Continue to charging');
    const button = nodes(h.tree).find(node => node.type === 'Button' && nodes(node).some(child => child.type === 'Text' && child.props.children === 'Continue to charging'));
    await button.props.onPress();
    if (charger.source === 'local') {
      assert.equal(h.pushes[0].pathname, '/station'); assert.equal(h.pushes[0].params.stationId, charger.id);
    } else {
      assert.equal(h.pushes[0].pathname, '/arrivalChargers'); assert.equal(h.pushes[0].params.chargerId, charger.id);
      assert.equal(h.pushes[0].params.chargerSource, 'ocpi');
    }
  }
});

test('the green route card opens immediately while initial GPS and road directions are still loading', () => {
  const waiting = mapHarness(true, false, false, true);
  const sheet = nodes(waiting.tree).find(node => node.type === 'Sheet');
  assert.ok(sheet, 'GPS acquisition must not delay rendering the route card');
  assert.equal(sheet.props.index, 0); assert.equal(sheet.props.animateOnMount, false);
  assert.ok(nodes(sheet).some(node => node.type === 'Text' && node.props.children === 'Preparing your route'));
  const start = nodes(sheet).find(node => node.props?.accessibilityLabel === 'Preparing route…');
  assert.equal(start.props.style.backgroundColor, '#4CAF50');
  assert.equal(start.props.disabled, true); start.props.onPress(); assert.equal(waiting.starts, 0);
  const browsing = mapHarness(false);
  const browseSheet = nodes(browsing.tree).find(node => node.type === 'Sheet');
  assert.equal(browseSheet.props.footerComponent, undefined);
  assert.equal(browseSheet.props.enablePanDownToClose, true);
  assert.equal(nodes(browsing.tree).some(node => node.props?.accessibilityLabel === 'Start navigation'), false);
});

test('Navigate to a local charger opens the map synchronously without a GPS preflight delay', () => {
  let stateIndex = 0; const routes = [];
  const viewModel = load('src/viewModels/useStationViewModel.tsx', {
    react: { useState: initial => [stateIndex++ === 2 ? { id: 1427, latitude: '3.150464', longitude: '101.698892' } : initial, () => {}],
      useEffect() {}, useCallback: fn => fn },
    'expo-router': { router: { push: route => routes.push(route) }, useLocalSearchParams: () => ({ stationId: '1427' }) },
    '@react-navigation/native': { useIsFocused: () => true },
    '~/context/AuthContext': { useAuth: () => ({ user: { id: 7 }, token: 'member' }) },
    '../services/StationService': { StationService: {} },
    './useLocalBookmark': { useLocalBookmark: () => ({ id: null, loading: false, saving: false, error: '', toggle() {}, refresh() {} }) },
  });
  viewModel.useStationViewModel().actions.navigateToStation();
  assert.equal(routes.length, 1, 'the navigation screen opens before requesting GPS');
  assert.equal(routes[0].pathname, '/map/map');
  assert.equal(routes[0].params.stationLatitude, '3.150464');
  assert.equal(routes[0].params.stationLongitude, '101.698892');
  assert.equal(routes[0].params.chargerSource, 'local'); assert.equal(routes[0].params.chargerId, '1427');
});
