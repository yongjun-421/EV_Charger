const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, ...globals, require(name) {
    if (name === '~/models/ChargingStart') return load('src/models/ChargingStart.ts', {});
    if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const jsx = (type, props) => ({ type, props });
const react = { useMemo: fn => fn() };
const nodes = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(nodes)
  : [node, ...nodes(node.props?.children)];
function expand(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(expand);
  if (typeof node.type === 'function') return expand(node.type(node.props));
  return { ...node, props: { ...node.props, children: expand(node.props?.children) } };
}
const component = value => ({ default: value, __esModule: true });

test('Home uses compact local and partner bookmark cards without connector details and opens the selected charger', () => {
  const selected = [];
  const mocks = { react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', Pressable: 'Button', TouchableOpacity: 'Button', StyleSheet: { create: value => value } },
    '@expo/vector-icons': { MaterialIcons: 'Icon' }, 'expo-router': { router: { push() {} } } };
  mocks['./ChargerDetailsStyles'] = load('src/components/ChargerDetailsStyles.ts', mocks);
  mocks['./ChargerDetailsCard'] = load('src/components/ChargerDetailsCard.tsx', mocks);
  const partnerCard = load('src/components/PartnerBookmarkCard.tsx', mocks);
  const home = load('src/components/List/BookmarkIndexList.tsx', { ...mocks, '../PartnerBookmarkCard': partnerCard }).default;
  const partner = { id: 1, source: 'ocpi', partner_station: { id: 'partner', name: 'Charger C', operator: 'Partner network', address: 'Partner address',
    is_simulated: true, connectors: [{ standard: 'Type 2', power_kw: 22, availability: 'available' }] } };
  const local = { id: 2, source: 'local', station: { id: 1427, name: 'Local Demo Charger A', connector_types: ['CCS2'], available_chargers_count: 3, chargers: [{}, {}, {}] } };
  const text = tree => nodes(tree).filter(node => node.type === 'Text').map(node => [node.props.children].flat(Infinity).join('')).join(' ');
  const third = { ...local, id: 3, station: { ...local.station, id: 1428, name: 'Another local charger' } };
  const fourth = { ...partner, id: 4, partner_station: { ...partner.partner_station, id: 'partner-b', name: 'Charger B' } };
  const tree = expand(home({ bookmarks: [partner, local, third, fourth], navigateBookmarked: bookmark => selected.push(bookmark) }));
  assert.equal(nodes(tree).filter(node => node.props?.accessibilityRole === 'button').length, 4, 'each saved bookmark has its own card, including bookmarks after the third');
  assert.match(text(tree), /Charger C/); assert.match(text(tree), /Local Demo Charger A/);
  assert.match(text(tree), /Partner network/); assert.match(text(tree), /PARTNER/); assert.match(text(tree), /LOCAL/);
  assert.match(text(tree), /1 \/ 1 available/); assert.match(text(tree), /3 \/ 3 available/);
  assert.doesNotMatch(text(tree), /Connectors|Type 2|CCS2|Bay 1|22 kW|View charger details for current prices/);
  nodes(tree).find(node => node.props?.accessibilityLabel === 'Charger C').props.onPress();
  nodes(tree).find(node => node.props?.accessibilityLabel === 'Local Demo Charger A').props.onPress();
  nodes(tree).find(node => node.props?.accessibilityLabel === 'Charger B').props.onPress();
  assert.equal(selected[0].id, 1); assert.equal(selected[1].id, 2);
  assert.equal(selected[2].id, 4);
  partner.partner_station.stale = true;
  const staleTree = expand(home({ bookmarks: [partner], navigateBookmarked() {} }));
  assert.match(text(staleTree), /Check availability/); assert.doesNotMatch(text(staleTree), /1 \/ 1 available/);
  assert.match(text(expand(partnerCard.default({ bookmark: partner, onPress() {} }))), /Connectors \(1\).*Type 2/);
});

test('local and partner detail pages share the page frame, with working Back to map and preserved charger identity', () => {
  const pushed = [], actions = [], params = { station: '', connectorId: 'a'.repeat(64) }; let token = 'member';
  const mocks = {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', ScrollView: 'Scroll', RefreshControl: 'Refresh',
      TouchableOpacity: 'Button', ActivityIndicator: 'Spinner', StyleSheet: { create: value => value } },
    '@expo/vector-icons': { MaterialIcons: 'Icon' },
    'expo-router': { router: { push: path => pushed.push(path), replace: path => pushed.push(path) }, Stack: { Screen: 'Header' }, useLocalSearchParams: () => params },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 12 }) },
  };
  mocks['./ChargerDetailsStyles'] = load('src/components/ChargerDetailsStyles.ts', mocks);
  mocks['./ChargerDetailsCard'] = load('src/components/ChargerDetailsCard.tsx', mocks);
  const page = load('src/components/ChargerDetailsPage.tsx', mocks);
  mocks['./LocalBookmarkButton'] = 'LocalBookmark';
  const localDetails = load('src/components/LocalMapDetails.tsx', mocks);
  const styles = mocks['./ChargerDetailsStyles'].chargerDetailsStyles;
  const local = load('app/(tabs)/station.tsx', {
    ...mocks, '~/components/ChargerDetailsPage': page, '~/components/LocalMapDetails': localDetails,
    '~/components/LocalChargingDetails': component(({ station, children }) => jsx(localDetails.default, { station, children, fullPage: true })),
    '~/components/ChargerDetailsStyles': { chargerDetailsStyles: styles },
    '../../src/components/Button': component(({ title, onPress }) => jsx('Button', { onPress, children: title })),
    '~/viewModels/useChargingProximity': { useChargingProximity: () => ({ blockReason: 'You must be within 100 metres of this charger to start charging.' }) },
    '~/models/ChargingProximity': { chargingPoint: () => ({ latitude: 3, longitude: 101 }) },
    '~/viewModels/useStationViewModel': { useStationViewModel: () => ({
      state: { stationData: { id: 1427, name: 'Local Demo Charger A', address: 'Local road', operating_hours: '24 Hours', chargers: [] },
        refreshing: true },
      actions: { navigateBack: () => actions.push('back'), onRefresh: () => actions.push('refresh'),
        navigateToStation: () => actions.push('navigate'), handleToggleBookmark: () => actions.push('bookmark'),
        navigateToChat: () => actions.push('chat'), setReportModalVisible: value => actions.push(['report', value]) },
    }) },
  }).default;
  const roaming = load('src/services/RoamingService.ts', { '../api/client': {} });
  const station = { id: 'partner-c', name: 'Charger C', operator: 'Partner', address: 'Partner road', latitude: 3.146464,
    longitude: 101.695892, connectors: [], is_simulated: true, stale: false, synced_at: null, warning: null };
  params.station = JSON.stringify(station);
  const partner = load('app/partnerCharger.tsx', {
    ...mocks, '~/components/ChargerDetailsPage': page, '~/components/MapProviderDetails': 'PartnerDetails',
    '~/components/BottomNavBar': 'BottomNav',
    '~/services/RoamingService': roaming, '~/context/AuthContext': { useAuth: () => ({ token }) },
  }).default;
  const localTree = expand(local()), partnerTree = expand(partner());
  const localScroll = nodes(localTree).find(node => node.type === 'Scroll');
  const partnerScroll = nodes(partnerTree).find(node => node.type === 'Scroll');
  assert.equal(JSON.stringify(localScroll.props.style), JSON.stringify(partnerScroll.props.style));
  assert.equal(JSON.stringify(localScroll.props.contentContainerStyle), JSON.stringify(partnerScroll.props.contentContainerStyle));
  assert.equal(partnerScroll.props.showsVerticalScrollIndicator, false);
  for (const tree of [localTree, partnerTree]) nodes(tree).find(node => node.props?.accessibilityLabel === 'Back to map').props.onPress();
  assert.equal(actions[0], 'back'); assert.equal(pushed[0], '/map/map');
  localScroll.props.refreshControl.props.onRefresh(); assert.equal(actions[1], 'refresh');
  assert.doesNotMatch(JSON.stringify(localTree), /Review|No reviews yet|Report a Problem|Live Chat|24 Hours/);
  for (const label of ['Navigate to charger', 'Save to bookmarks']) {
    const button = nodes(localTree).find(node => node.type === 'Button' && node.props.children?.props?.children === label);
    button.props.onPress();
  }
  assert.deepEqual(actions.slice(-2), ['navigate', 'bookmark']);
  const details = nodes(partnerTree).find(node => node.type === 'PartnerDetails');
  assert.equal(details.props.fullPage, true); assert.equal(details.props.station.id, station.id);
  assert.equal(details.props.initialConnectorId, params.connectorId);
  assert.equal(nodes(partnerTree).find(node => node.type === 'Header').props.options.headerShown, false);
  const bottomNav = nodes(partnerTree).find(node => node.type === 'BottomNav');
  assert.equal(bottomNav.props.activeTab, 'map/map');
  for (const [tab, route] of [['index', '/(tabs)'], ['map/map', '/(tabs)/map/map'], ['qr', '/(tabs)/qr'],
    ['tripPlanner', '/(tabs)/tripPlanner'], ['profile', '/(tabs)/profile']]) {
    bottomNav.props.onNavigate(tab); assert.equal(pushed.at(-1), route);
  }
  params.connectorId = 'invalid';
  assert.equal(nodes(expand(partner())).some(node => node.type === 'PartnerDetails'), false);
  params.connectorId = ''; token = null;
  assert.equal(nodes(expand(partner())).some(node => node.type === 'PartnerDetails'), false);
});

test('the full-page partner bookmark button matches local actions and retains loading and error safeguards', () => {
  let toggled = 0;
  const state = { signedIn: true, id: null, loading: false, saving: false, error: '', toggle: () => toggled++, refresh() {} };
  const styles = { refresh: { backgroundColor: '#E8F5E9' }, provider: { color: '#25632B' } };
  const feature = load('src/components/PartnerBookmarkButton.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button' }, '@expo/vector-icons': { MaterialIcons: 'Icon' },
    '@react-navigation/native': { useIsFocused: () => true }, '../context/AuthContext': { useAuth: () => ({ user: { id: 1 }, token: 'member' }) },
    '../viewModels/usePartnerBookmark': { usePartnerBookmark: () => state }, './ChargerDetailsStyles': { chargerDetailsStyles: styles },
  }).default;
  const render = () => expand(feature({ locationId: 'partner-c', appearance: 'button' }));
  const button = () => nodes(render()).find(node => node.type === 'Button');
  assert.equal(button().props.style, styles.refresh);
  assert.equal(nodes(render()).some(node => node.type === 'Icon'), false);
  button().props.onPress(); assert.equal(toggled, 1);
  state.id = 7;
  assert.equal(nodes(render()).some(node => node.type === 'Text' && node.props.children === 'Remove bookmark'), true);
  for (const patch of [{ loading: true }, { saving: true }, { error: 'Offline' }, { signedIn: false }]) {
    Object.assign(state, { loading: false, saving: false, error: '', signedIn: true }, patch);
    assert.equal(button().props.disabled, true);
  }
});

test('the shared bottom navigation works in both tab screens and partner detail pages', () => {
  const feature = load('src/components/BottomNavBar.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', TouchableOpacity: 'Button', Dimensions: { get: () => ({ width: 400 }) }, StyleSheet: { create: value => value, flatten: value => value } },
    '@expo/vector-icons': { MaterialIcons: 'Icon' }, 'react-native-svg': { default: 'Svg', Path: 'Path', __esModule: true },
  }).default;
  const standalone = [], tabs = [];
  for (const props of [{ activeTab: 'map/map', onNavigate: route => standalone.push(route) },
    { state: { index: 1, routes: [{ key: 'home' }, { key: 'map' }] }, descriptors: { map: { options: {} } }, navigation: { navigate: route => tabs.push(route) } }]) {
    const tree = expand(feature(props));
    for (const button of nodes(tree).filter(node => node.type === 'Button')) button.props.onPress();
    assert.equal(nodes(tree).find(node => node.type === 'Icon' && node.props.name === 'map').props.color, '#212121');
  }
  assert.deepEqual(standalone, ['index', 'map/map', 'qr', 'tripPlanner', 'profile']);
  assert.deepEqual(tabs, standalone);
});

test('the local map bookmark button saves the selected station and offers removal and retry states', () => {
  const inputs = []; let toggles = 0, retries = 0;
  const state = { signedIn: true, id: null, loading: false, saving: false, error: '', toggle: () => toggles++, refresh: () => retries++ };
  const button = load('src/components/LocalBookmarkButton.tsx', {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { View: 'View', Text: 'Text', TouchableOpacity: 'Button' },
    '@expo/vector-icons': { MaterialIcons: 'Icon' },
    '@react-navigation/native': { useIsFocused: () => true }, '../context/AuthContext': { useAuth: () => ({ user: { id: 7 }, token: 'member' }) },
    '../viewModels/useLocalBookmark': { useLocalBookmark: (...args) => { inputs.push(args); return state; } },
    './ChargerDetailsStyles': { chargerDetailsStyles: {} },
  }).default;
  const render = () => expand(button({ stationId: 1427 }));
  const find = label => nodes(render()).find(node => node.type === 'Button' && [node.props.children].flat().some(child => child?.props?.children === label));
  find('Save to bookmarks').props.onPress(); assert.equal(toggles, 1);
  assert.deepEqual(inputs[0], ['1427', 7, 'member', true]);
  state.id = 127;
  find('Remove bookmark').props.onPress(); assert.equal(toggles, 2);
  state.loading = true; assert.equal(find('Checking bookmark…').props.disabled, true);
  state.loading = false; state.saving = true; assert.equal(find('Saving…').props.disabled, true);
  state.saving = false; state.error = 'Could not update this bookmark.';
  assert.equal(find('Remove bookmark').props.disabled, true);
  find('Retry bookmark').props.onPress(); assert.equal(retries, 1);
});

test('local payment completion offers Back to Home without opening a review prompt', async () => {
  const slots = [], requests = [], navigations = [], alerts = []; let cursor = 0, started = false, cleanup;
  const hooks = { useCallback: fn => fn, useState(initial) {
    const index = cursor++; if (!(index in slots)) slots[index] = initial;
    return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }];
  } };
  const screen = load('app/summary.tsx', {
    react: hooks, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { SafeAreaView: 'SafeArea', View: 'View', Text: 'Text', TouchableOpacity: 'Button', ScrollView: 'Scroll',
      ActivityIndicator: 'Spinner', Modal: 'Modal', FlatList: 'List', Alert: { alert: (...args) => alerts.push(args) } },
    '@expo/vector-icons': { MaterialIcons: 'Icon', MaterialCommunityIcons: 'Icon' },
    'expo-router': { useRouter: () => ({ replace: path => navigations.push(path) }), useLocalSearchParams: () => ({ sessionId: '7' }),
      useFocusEffect: fn => { if (!started) { started = true; cleanup = fn(); } } },
    '~/api/client': { get: async path => {
      requests.push(path);
      return { data: path.startsWith('/sessions/') ? { id: 7, status: 'completed', cost: '5.00', can_pay: true,
        payment_status: 'unpaid', start_time: '2026-11-23T00:00:00Z', end_time: '2026-11-23T00:30:00Z', energy_consumed: 10, charger: { fee: 0.5 } }
        : { data: path === '/my-active-vouchers' ? [] : null } };
    }, post: async (path, body) => { requests.push({ path, body }); return { data: { data: { net_amount: '5.00' } } }; } },
  }, { AbortController, setTimeout, clearTimeout }).default;
  const render = () => { cursor = 0; return expand(screen()); };
  const button = label => nodes(render()).find(node => node.type === 'Button' && node.props.children?.props?.children === label);
  try {
    render(); await new Promise(resolve => setImmediate(resolve));
    await button('Confirm payment').props.onPress();
    assert.equal(requests.filter(request => request.path === '/charging-sessions/finalize').length, 1);
    assert.doesNotMatch(JSON.stringify(render()), /Review|Rate this|Confirm payment/);
    assert.equal(alerts[0][0], 'Payment Successful');
    assert.equal(button('Back to Home').props.disabled, false);
    button('Back to Home').props.onPress(); assert.equal(navigations[0], '/(tabs)');
    assert.equal(requests.some(request => typeof request === 'string' && request.includes('/reviews')), false);
  } finally { cleanup?.(); }
});
