const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const jsx = (type, props) => ({ type, props });
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];
function render(state = {}) {
  let stops = 0, continues = 0; const routes = [];
  const navigation = { visible: true, active: true, arrived: false, atCharger: false, locating: false, error: '',
    stop: () => stops++, continueAfterCharging: () => continues++, canContinueCharging: true, ...state };
  const point = { latitude: 3, longitude: 101 };
  const module = { exports: {} };
  const mocks = {
    react: { useState: value => [value, () => {}], useRef: () => ({ current: null }), useEffect() {}, useMemo: fn => fn() },
    'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button',
      Dimensions: { get: () => ({ width: 393, height: 800 }) }, ScrollView: 'Scroll', ActivityIndicator: 'Spinner', StyleSheet: { absoluteFillObject: {} } },
    'react-native-maps': { __esModule: true, default: 'Map', Marker: 'Marker', Polyline: 'Line' },
    '@expo/vector-icons': { MaterialIcons: 'Icon', FontAwesome5: 'Icon' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom: 24 }) }, 'expo-router': { router: {} },
    '~/components/Modal/PopUpModal': 'Modal', '~/components/NavigationUserMarker': 'UserMarker', '~/components/trip/TripEstimateSummary': 'Estimate',
    '~/components/ChargerMapMarker': 'Marker',
    '~/components/NavigationDriveControls': { NavigationTurnBanner: 'TurnBanner', NavigationArrivalBar: 'ArrivalBar' },
    '~/viewModels/DisplayRouteViewModel': { useRouteViewModel: () => ({ routeData: {
      origin: point, destination: point, charger: point, path: [point, { latitude: 3.1, longitude: 101 }],
      stationName: 'Charger C', total_distance: 5, arrival_soc: 50, warnings: [], destinationCharger: { source: 'ocpi', id: 'station' },
    } }) },
    '~/viewModels/useInAppNavigation': { useInAppNavigation: route => { routes.push(route); return navigation; } },
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/maproute.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return { tree: module.exports.default(), navigation, routes, get stops() { return stops; }, get continues() { return continues; } };
}

test('Trip Planner uses the same turn banner and arrival bar as the map with a light map and space for both overlays', () => {
  const h = render(), all = nodes(h.tree);
  const banner = all.find(node => node.type === 'TurnBanner'), bar = all.find(node => node.type === 'ArrivalBar');
  assert.equal(banner.props.navigation, h.navigation); assert.equal(bar.props.navigation, h.navigation);
  assert.equal(all.some(node => node.type === 'Scroll'), false, 'the old tall navigation card is hidden while driving');
  assert.equal(all.find(node => node.props?.accessibilityLabel === 'Current route directions').props.style.top, 36);
  assert.equal(all.find(node => node.props?.accessibilityLabel === 'Navigation arrival information').props.style.bottom, 36);
  const map = all.find(node => node.type === 'Map');
  assert.equal(map.props.userInterfaceStyle, 'light'); assert.equal(map.props.customMapStyle, undefined);
  assert.equal(map.props.mapPadding.top, 208); assert.equal(map.props.mapPadding.bottom, 164);
  assert.equal(h.routes[0].arrivalRadiusMetres, 100); assert.equal(h.routes[0].chargerArrivalRadiusMetres, 100);
  bar.props.onStop(); assert.equal(h.stops, 1);
});

test('Trip Planner restores arrival and charging-stop actions, while stopping restores the trip preview', () => {
  for (const state of [{ arrived: true }, { atCharger: true }, { active: false }]) {
    const h = render(state), all = nodes(h.tree);
    assert.equal(all.some(node => node.type === 'ArrivalBar' || node.type === 'TurnBanner'), false);
    assert.ok(all.some(node => node.type === 'Scroll'));
    const content = JSON.stringify(h.tree);
    if (state.arrived) assert.match(content, /Destination reached|Continue to charging/);
    if (state.atCharger) {
      const button = all.find(node => node.type === 'Button' && node.props.children?.props?.children === 'Continue after charging');
      assert.ok(button); button.props.onPress(); assert.equal(h.continues, 1);
    }
    if (state.active === false) assert.match(content, /Save Trip/);
  }
});
