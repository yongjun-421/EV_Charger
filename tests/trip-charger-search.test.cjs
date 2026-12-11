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
const search = load('src/services/TripChargerService.ts', { '../api/client': {}, './RoamingService': {} });
const chargers = [
  { id: '7', source: 'local', name: 'Local Demo Charger A', operator: 'Local network', address: 'Jalan Test near Charger C', latitude: 3.1, longitude: 101.6 },
  { id: '7', source: 'ocpi', name: 'Charger C', operator: 'Partner Network', address: 'Kuala Lumpur', latitude: 3.2, longitude: 101.7 },
];
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes) : [node, ...nodes(node.props?.children)];

test('charger search matches names, providers and addresses without mixing local and partner identities', () => {
  assert.equal(search.searchTripChargers(chargers, '   '), chargers);
  assert.equal(search.searchTripChargers(chargers, ' CHARGER   c ')[0], chargers[1]);
  assert.equal(search.searchTripChargers(chargers, 'local network')[0], chargers[0]);
  assert.equal(search.searchTripChargers(chargers, 'kuala lumpur')[0], chargers[1]);
  assert.equal(search.searchTripChargers(chargers, 'unknown charger').length, 0);
  assert.equal(search.searchTripChargers([{ ...chargers[0], name: 'Café charger' }], 'cafe')[0].source, 'local');
});

test('an exact Charger C search excludes Charger A whose address only mentions being near Charger C', () => {
  const matches = search.searchTripChargers(chargers, ' Charger C ');
  assert.equal(matches.length, 1); assert.equal(matches[0], chargers[1]);
  assert.equal(search.searchTripChargers(chargers, 'near charger c')[0], chargers[0], 'address searches still work when no charger has that exact name');
  const duplicate = { ...chargers[1], source: 'local', id: '99' };
  assert.equal(search.searchTripChargers([...chargers, duplicate], 'charger c').length, 2, 'same-named chargers from different networks retain their identities');
  const partial = search.searchTripChargers(chargers, 'charger');
  assert.equal(partial[0], chargers[1], 'a charger name prefix ranks above a name containing the query');
});

function harness(withLocation = true, initialSelection = chargers[0]) {
  const states = [], refs = [], effects = [], pendingEffects = []; let cursor = 0, effectCursor = 0, selected = initialSelection, confirmed = null, recentered = 0, dismissed = 0;
  const cameras = [], fits = [], position = { latitude: 3.15, longitude: 101.65, accuracy: 5, timestamp: Date.now() };
  const component = load('src/components/trip/TripChargerPicker.tsx', {
    react: { useState(initial) { const i = cursor++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in refs)) refs[i] = { current: initial === false ? false : {
        animateToRegion: (...args) => cameras.push(args), fitToCoordinates: (...args) => fits.push(args), animateCamera: (...args) => cameras.push(args) } }; return refs[i]; },
      useEffect(fn, deps) { const i = effectCursor++, previous = effects[i];
        if (!previous || deps.some((value, index) => value !== previous[index])) { effects[i] = deps; pendingEffects.push(fn); } }, useMemo: fn => fn() },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TextInput: 'Search', FlatList: 'Results', Modal: 'Modal', ScrollView: 'Scroll',
      TouchableOpacity: 'Button', ActivityIndicator: 'Spinner', Keyboard: { dismiss: () => dismissed++ }, StyleSheet: { create: value => value } },
    'react-native-maps': { __esModule: true, default: 'Map', PROVIDER_GOOGLE: 'google' }, '@expo/vector-icons': { MaterialIcons: 'Icon' },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom: 24 }) },
    '../../viewModels/useTripChargerPicker': { useTripChargerPicker: () => ({ chargers, selected, warnings: [],
      select: row => { selected = row; }, clearSelection: () => { selected = null; } }) },
    '../../viewModels/useInAppNavigation': { useInAppNavigation: (route, map, preview, track, follow) => {
      assert.equal(route, null); assert.equal(track, true); assert.equal(follow, false);
      return { visible: true, fix: withLocation ? position : null, error: withLocation ? '' : 'Allow location access in phone settings.',
        recenter: () => recentered++, onMapReady() {} };
    } },
    '../../services/TripChargerService': search, '../ChargerMapMarker': 'ChargerPin', '../NavigationUserMarker': 'MyLocation',
  }).default;
  return { position, cameras, fits, get selected() { return selected; }, get confirmed() { return confirmed; },
    get recentered() { return recentered; }, get dismissed() { return dismissed; },
    render() { cursor = effectCursor = 0; const tree = component({ token: 'user', onClose() {}, onSelect: row => { confirmed = row; } });
      for (const fn of pendingEffects.splice(0)) fn(); return tree; } };
}

test('the destination map shows current GPS position and includes it when showing all chargers', () => {
  const h = harness(), all = nodes(h.render());
  assert.equal(all.find(node => node.type === 'MyLocation').props.coordinate, h.position);
  assert.equal(all.filter(node => node.type === 'ChargerPin').length, 2);
  all.find(node => node.props?.accessibilityLabel === 'Show my current location').props.onPress();
  assert.equal(h.recentered, 1);
  all.find(node => node.type === 'Button' && JSON.stringify(node.props.children).includes('Show all chargers')).props.onPress();
  assert.equal(h.fits[0][0].length, 3); assert.equal(h.fits[0][0][2], h.position);
});

test('opening the destination picker zooms to the current location once rather than fitting all chargers', () => {
  const h = harness(true, null);
  nodes(h.render()).find(node => node.type === 'Map').props.onMapReady(); h.render();
  assert.equal(h.cameras.length, 1); assert.equal(h.cameras[0][0].zoom, 17);
  assert.equal(h.cameras[0][0].center.latitude, h.position.latitude);
  assert.equal(h.fits.length, 0, 'Show all chargers is an explicit user action');
  h.render(); assert.equal(h.cameras.length, 1, 'ordinary renders do not undo the user camera view');
});

test('search results select the exact charger, zoom to it and wait for Use as destination to confirm', () => {
  const h = harness();
  nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('charger c');
  assert.equal(h.selected, null, 'a new search clears a previously selected destination');
  const all = nodes(h.render()), results = all.find(node => node.type === 'Results');
  assert.equal(results.props.data.length, 1); assert.equal(results.props.data[0], chargers[1]);
  assert.equal(all.filter(node => node.type === 'ChargerPin').length, 1);
  results.props.renderItem({ item: results.props.data[0] }).props.onPress();
  assert.equal(h.selected, chargers[1]); assert.equal(h.confirmed, null);
  assert.equal(h.cameras[0][0].latitude, chargers[1].latitude);
  const selected = nodes(h.render());
  assert.equal(selected.find(node => node.type === 'Search').props.value, '');
  selected.find(node => node.type === 'Button' && JSON.stringify(node.props.children).includes('Use as destination')).props.onPress();
  assert.equal(h.confirmed.source, 'ocpi'); assert.equal(h.confirmed.id, '7');
});

test('typing Charger C moves the visible map to Charger C before a result is selected', () => {
  const h = harness();
  nodes(h.render()).find(node => node.type === 'Map').props.onMapReady(); h.render();
  nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('charger c');
  const all = nodes(h.render());
  assert.equal(h.cameras.at(-1)[0].latitude, chargers[1].latitude);
  assert.equal(h.cameras.at(-1)[0].longitude, chargers[1].longitude);
  assert.equal(all.find(node => node.type === 'Results').props.data[0], chargers[1]);
  assert.equal(h.selected, null); assert.equal(h.confirmed, null);
});

test('denied GPS and empty searches do not prevent searching listed chargers or invent a user position', () => {
  const h = harness(false);
  assert.equal(nodes(h.render()).some(node => node.type === 'MyLocation'), false);
  nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('no such charger');
  let all = nodes(h.render()), results = all.find(node => node.type === 'Results');
  assert.equal(results.props.data.length, 0); assert.match(JSON.stringify(results.props.ListEmptyComponent), /No matching chargers/);
  all.find(node => node.props?.accessibilityLabel === 'Clear charger search').props.onPress();
  assert.equal(nodes(h.render()).filter(node => node.type === 'ChargerPin').length, 2);
  nodes(h.render()).find(node => node.type === 'Search').props.onChangeText('jalan test');
  results = nodes(h.render()).find(node => node.type === 'Results');
  results.props.renderItem({ item: results.props.data[0] }).props.onPress();
  assert.equal(h.selected.source, 'local');
});
