const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const flush = () => new Promise(resolve => setImmediate(resolve));
function load(file, mocks, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.React } }).outputText,
    { module, exports: module.exports, ...extra, require(name) { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
function expandCard(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(expandCard);
  if (typeof node.type === 'function') return expandCard(node.type({ ...node.props, children: node.children }));
  return { ...node, children: node.children.map(expandCard) };
}
function localCardMocks(react, pushed) {
  const mocks = { react, 'react-native': { Text: 'Text', View: 'View', TouchableOpacity: 'Button', StyleSheet: { create: value => value } },
    '@expo/vector-icons': { MaterialIcons: 'Icon' }, 'expo-router': { router: { push: route => pushed.push(route) } } };
  mocks['./ChargerDetailsStyles'] = load('src/components/ChargerDetailsStyles.ts', mocks);
  mocks['./ChargerDetailsCard'] = load('src/components/ChargerDetailsCard.tsx', mocks);
  mocks['./ReservationTimeFields'] = load('src/components/ReservationTimeFields.tsx', mocks);
  mocks['./LocalBookmarkButton'] = 'LocalBookmark';
  mocks['./LocalMapDetails'] = load('src/components/LocalMapDetails.tsx', mocks);
  return mocks;
}
const identity = () => ({ source: 'ocpi', location_id: 'location-1', station: 'Charger A', provider: 'Provider', time_zone: 'Asia/Kuala_Lumpur', is_simulated: true, stale: false });
const options = () => ({ ...identity(), connectors: ['a', 'b'].map(id => ({ id, label: `Bay ${id}`, standard: 'CCS2', power_kw: 50, availability: 'available', can_estimate: true, unavailable_reason: null })) });
const quote = () => ({ ...identity(), is_estimate: true, connector_id: 'a', connector: 'Bay a · CCS2', mode: 'energy', input_value: 10, power_kw: 50,
  estimated_energy_kwh: 10, duration_minutes: 12, starts_at: '2026-11-18T04:00:00Z', ends_at: '2026-11-18T04:12:00Z', tariff_id: 'DC', assumptions: 'Constant rated power.',
  breakdown: { currency: 'MYR', subtotal: 6, tax: 0.36, total: 6.36, lines: [
    { type: 'ENERGY', start: '2026-11-18T04:00:00Z', end: '2026-11-18T04:12:00Z', quantity: 10, billed_quantity: 10, unit: 'kWh', unit_price: 0.5, vat_percent: 6, subtotal: 5, tax: 0.3, total: 5.3 },
    { type: 'FLAT', start: '2026-11-18T04:00:00Z', end: '2026-11-18T04:12:00Z', quantity: 1, billed_quantity: 1, unit: 'session', unit_price: 1, vat_percent: 6, subtotal: 1, tax: 0.06, total: 1.06 },
  ] } });

test('cost estimates use a separate endpoint and preserve the selected source, connector, mode and amount', async () => {
  const calls = [];
  const api = load('src/services/ChargingEstimateService.ts', { '../api/client': {
    get: async (...args) => { calls.push(args); return { data: { data: options() } }; },
    post: async (...args) => { calls.push(args); return { data: { data: quote() } }; },
  } });
  await api.fetchEstimateOptions('ocpi', 'location-1'); assert.equal(calls[0][0], '/charging/estimate-options/ocpi/location-1');
  assert.equal((await api.calculateChargingEstimate('ocpi', 'location-1', 'a', 'energy', '10')).breakdown.total, 6.36);
  assert.equal(calls[1][0], '/charging/cost-estimate'); assert.equal(calls[1][1].connector_id, 'a'); assert.equal(calls[1][1].value, '10');
  await assert.rejects(api.calculateChargingEstimate('ocpi', 'location-1', 'b', 'energy', '10'), /verified/);
  await assert.rejects(api.fetchEstimateOptions('local', 'location-1'), /verified/);
  assert.equal(calls.some(call => /session|payment|reserve/.test(call[0])), false);
});
test('invalid quantities never request estimates and malformed or stale totals cannot appear as a quote', async () => {
  let requests = 0;
  const api = load('src/services/ChargingEstimateService.ts', { '../api/client': { post: async () => { requests++; } } });
  for (const value of ['', '0', '-1', '1e2', '10001', '1.234']) await assert.rejects(api.calculateChargingEstimate('ocpi', 'location-1', 'a', 'energy', value), /Enter/);
  assert.equal(requests, 0); assert.equal(api.parseChargingEstimate(quote()).breakdown.total, 6.36);
  for (const mutate of [q => q.stale = true, q => q.breakdown.total = 5, q => q.ends_at = q.starts_at,
    q => q.estimated_energy_kwh = 20, q => q.breakdown.lines[0].unit = 'hour', q => q.breakdown.lines[0].tax = -1]) {
    const q = quote(); mutate(q); assert.throws(() => api.parseChargingEstimate(q), /verified/);
  }
  const zero = quote(); zero.breakdown = { currency: 'MYR', subtotal: 0, tax: 0, total: 0, lines: [{ ...zero.breakdown.lines[0], unit_price: 0, vat_percent: 0, subtotal: 0, tax: 0, total: 0 }] };
  assert.equal(api.parseChargingEstimate(zero).breakdown.total, 0);
  const duplicate = options(); duplicate.connectors[1].id = 'a'; assert.throws(() => api.parseEstimateLocation(duplicate), /verified/);
});
function harness() {
  const slots = [], effects = [], reads = [], quotes = [], refreshes = [];
  let cursor = 0, effectCursor = 0, focused = true;
  const request = list => new Promise((resolve, reject) => list.push({ resolve, reject }));
  const feature = load('src/viewModels/useChargingCostEstimate.ts', {
    react: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], v => slots[i] = typeof v === 'function' ? v(slots[i]) : v]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i]; if (!old || deps.some((v, j) => v !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
    },
    '@react-navigation/native': { useIsFocused: () => focused },
    '../services/ChargingEstimateService': { fetchEstimateOptions: (...args) => { const p = request(reads); reads.at(-1).args = args; return p; },
      calculateChargingEstimate: (...args) => { const p = request(quotes); quotes.at(-1).args = args; return p; },
      estimateInputError: (_mode, value) => Number(value) > 0 ? null : 'Enter a positive amount.', estimateError: () => 'Could not calculate estimate.' },
    '../services/RoamingService': { refreshRoamingCatalog: () => request(refreshes) },
  }, { AbortController });
  return { reads, quotes, refreshes, render(source = 'ocpi', id = 'location-1', connector = '') { cursor = effectCursor = 0; return feature.useChargingCostEstimate(source, id, connector); },
    focus: value => focused = value, close: () => effects.forEach(effect => effect.cleanup?.()) };
}
async function ready(h) { h.render(); h.reads[0].resolve(options()); await flush(); return h.render(); }

test('changing quantity, connector or mode clears the estimate and ignores earlier calculations', async () => {
  const h = harness(); await ready(h); h.render().changeValue('10'); let state = h.render();
  void state.calculate(); void state.calculate(); assert.equal(h.quotes.length, 1);
  state.changeValue('20'); state = h.render(); void state.calculate(); assert.equal(h.quotes.length, 2);
  h.quotes[0].resolve(quote()); await flush(); assert.equal(h.render().quote, null); assert.equal(h.render().busy, true);
  h.quotes[1].resolve({ ...quote(), input_value: 20 }); await flush(); assert.equal(h.render().quote.input_value, 20);
  h.render().select('b'); assert.equal(h.render().quote, null);
  h.render().changeMode('duration'); assert.equal(h.render().mode, 'duration'); assert.equal(h.render().value, ''); h.close();
});
test('leaving the screen ignores late results and a missing selected connector cannot be substituted silently', async () => {
  const h = harness(); await ready(h); h.render().changeValue('10'); void h.render().calculate();
  h.focus(false); h.render(); h.quotes[0].resolve(quote()); await flush(); assert.equal(h.render().quote, null); h.close();
  const missing = harness(); missing.render('ocpi', 'location-1', 'removed'); missing.reads[0].resolve(options()); await flush();
  assert.equal(missing.render('ocpi', 'location-1', 'removed').connector, undefined);
  await missing.render('ocpi', 'location-1', 'removed').calculate(); assert.equal(missing.quotes.length, 0); missing.close();
});
test('refresh failure cannot reuse an old quote or pretend prices are current', async () => {
  const h = harness(); await ready(h); h.render().refresh(); h.render(); assert.equal(h.refreshes.length, 1);
  h.refreshes[0].reject(Error('offline')); await flush(); assert.equal(h.render().location, null); assert.equal(h.render().quote, null);
  assert.match(h.render().error, /Could not calculate/); assert.equal(h.reads.length, 1); h.close();
});

test('estimate screen presents the full price breakdown without charging or payment controls', () => {
  const events = [];
  const state = { location: options(), connector: options().connectors[0], mode: 'energy', value: '10', quote: quote(), loading: false, busy: false, error: '',
    refresh() {}, calculate: () => events.push('estimate'), select: id => events.push(id), changeMode: mode => events.push(mode), changeValue() {} };
  const react = { createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }) };
  const feature = load('app/estimateChargingCost.tsx', {
    react, 'react-native': { ActivityIndicator: 'Spinner', ScrollView: 'Scroll', Text: 'Text', TextInput: 'Input', TouchableOpacity: 'Button', View: 'View', StyleSheet: { create: v => v } },
    'expo-router': { Stack: { Screen: 'Screen' }, router: {}, useLocalSearchParams: () => ({ source: 'ocpi', locationId: 'location-1' }) },
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 0 }) }, '~/context/AuthContext': { useAuth: () => ({ token: 'member' }) },
    '~/viewModels/useChargingCostEstimate': { useChargingCostEstimate: () => state },
  });
  const outer = feature.default(); const tree = outer.type(outer.props);
  const text = n => n == null || n === false ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(text).join('') : text(n.children);
  const nodes = n => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(nodes) : [n, ...n.children.flatMap(nodes)];
  assert.match(text(tree), /MYR 6.36/); assert.match(text(tree), /Tax: MYR 0.36/);
  const buttons = nodes(tree).filter(n => n.type === 'Button');
  assert.equal(buttons.some(n => /Start charging|Pay with/.test(text(n))), false);
  buttons.find(n => text(n) === 'Calculate estimate').props.onPress(); assert.equal(events[0], 'estimate');
});

test('local map charger cards do not offer a separate charging estimate', () => {
  const pushed = []; let stopped = false;
  const react = { createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }) };
  const feature = load('src/components/ChargingStation.tsx', localCardMocks(react, pushed));
  const tree = expandCard(feature.default({ station: { id: 12, name: 'Local', connector_types: [], chargers: [] } }));
  const text = n => n == null || n === false ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(text).join('') : text(n.children);
  const nodes = n => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(nodes) : [n, ...n.children.flatMap(nodes)];
  assert.equal(nodes(tree).some(n => n.type === 'Button' && text(n) === 'Estimate charging cost'), false);
  assert.equal(pushed.length, 0);
});

test('local map details use the shared partner design and keep local station actions and prices', () => {
  const pushed = []; let details = 0;
  const react = { createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }) };
  const mocks = localCardMocks(react, pushed);
  const styles = mocks['./ChargerDetailsStyles'].chargerDetailsStyles;
  const feature = mocks['./LocalMapDetails'];
  const tree = expandCard(feature.default({ station: { id: 1427, name: 'Local Demo Charger A', operator: 'FYP Local Charging Network',
    address: 'Test location', chargers: [
      { id: 1, connector_type: 'Type 2', power_output: '22.00', fee: '0.35', status: 'available' },
      { id: 2, connector_type: 'CCS2', power_output: 50, fee: 0, status: 'available' },
      { id: 3, connector_type: 'CHAdeMO', power_output: null, fee: null, status: 'offline' },
    ] }, showBookmark: true, onOpenDetails: () => details++ }));
  const text = n => n == null || n === false ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(text).join('') : text(n.children);
  const nodes = n => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(nodes) : [n, ...n.children.flatMap(nodes)];
  assert.equal(tree.props.style, styles.content);
  assert.match(text(tree), /Provider: FYP Local Charging Network/);
  assert.match(text(tree), /Bay 1 · 22 kWavailableMYR 0.35 \/ kWh/);
  assert.match(text(tree), /MYR 0.00 \/ kWh/); assert.match(text(tree), /Power not suppliedofflinePrice not available/);
  const buttons = nodes(tree).filter(n => n.type === 'Button');
  const bookmark = nodes(tree).find(n => n.type === 'LocalBookmark');
  assert.equal(bookmark.props.stationId, 1427, 'the local map card exposes saving for the exact selected station');
  buttons.find(n => text(n) === 'Reserve for later').props.onPress();
  assert.equal(pushed[0].pathname, '/reservation/reservation'); assert.equal(pushed[0].params.stationId, '1427');
  buttons.find(n => text(n) === 'View charger details').props.onPress(); assert.equal(details, 1);
  buttons.find(n => text(n) === 'Session History →').props.onPress(); assert.equal(pushed[1], '/session_history');
  assert.equal(buttons.some(n => text(n) === 'Estimate charging cost'), false);
});

test('local reservation uses the shared charger card and keeps connector, date/time and booking actions', () => {
  let picker = null, submitted = 0;
  const changes = [];
  const state = {
    stationData: { id: 1427, name: 'Local Demo Charger A', operator: 'Local provider', address: 'Test location',
      chargers: [{ id: 7, connector_type: 'Type 2', power_output: 22, fee: 0.35, status: 'available' }] },
    timeSlot: { date: new Date('2026-12-01T02:00:00Z'), startTime: null, endTime: null }, selectedBay: null,
    reservationAvailability: { loading: false, error: '', isReserved: () => false }, today: new Date(),
    isSubmitting: false, handleBaySelection: index => { state.selectedBay = index; }, submitReservation: () => submitted++,
    handleDateChange: (_event, value) => { changes.push('date'); state.timeSlot.date = value; },
    handleStartTimeChange: (_event, value) => { changes.push('start'); state.timeSlot.startTime = value; },
    handleEndTimeChange: (_event, value) => { changes.push('end'); state.timeSlot.endTime = value; },
  };
  const react = { createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState: () => [picker, value => { picker = value; }] };
  const mocks = localCardMocks(react, []);
  const screen = load('app/reservation/reservation.tsx', {
    ...mocks, 'react-native': { ...mocks['react-native'], ScrollView: 'Scroll', ActivityIndicator: 'Spinner', Platform: { OS: 'android' } },
    '~/components/ReservationDateTimePicker': 'DateTimePicker', 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ bottom: 12 }) },
    '~/components/Modal/PopUpModal': 'Modal', '~/components/ChargerDetailsCard': mocks['./ChargerDetailsCard'],
    '~/components/ReservationTimeFields': mocks['./ReservationTimeFields'],
    '~/components/ChargerDetailsStyles': mocks['./ChargerDetailsStyles'],
    '../../src/viewModels/ReservationViewModel': { useReserveViewModel: () => state },
  }).default;
  const text = n => n == null || n === false ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(text).join('') : text(n.children);
  const nodes = n => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(nodes) : [n, ...n.children.flatMap(nodes)];
  const render = () => expandCard(screen());
  const button = label => nodes(render()).find(n => n.type === 'Button' && text(n).startsWith(label));
  assert.equal(render().type, 'Scroll');
  assert.match(text(render()), /Provider: Local provider/); assert.match(text(render()), /Bay 1 · 22 kWavailableMYR 0.35 \/ kWh/);
  assert.equal(button('Reserve').props.disabled, true);
  nodes(render()).find(n => n.props.accessibilityRole === 'radio').props.onPress();
  assert.equal(state.selectedBay, 0);
  assert.equal(button('Reserve').props.disabled, true, 'choose both booking times before reserving');
  for (const [label, value] of [['Date', 'date'], ['Start time', 'start'], ['End time', 'end']]) {
    button(label).props.onPress();
    const datePicker = nodes(render()).find(n => n.type === 'DateTimePicker');
    assert.equal(datePicker.props.mode, value === 'date' ? 'date' : 'time');
    datePicker.props.onChange({ type: 'set' }, new Date('2026-12-01T04:00:00Z'));
    assert.equal(picker, null);
  }
  assert.deepEqual(changes, ['date', 'start', 'end']);
  button('Date').props.onPress();
  nodes(render()).find(n => n.type === 'DateTimePicker').props.onChange({ type: 'dismissed' }, new Date());
  assert.equal(picker, null); assert.deepEqual(changes, ['date', 'start', 'end'], 'Cancel does not replace the chosen date');
  button('Reserve').props.onPress(); assert.equal(submitted, 1);
  state.reservationAvailability.isReserved = () => true;
  assert.equal(button('Reserve').props.disabled, true);
  assert.match(text(render()), /Reserved · unavailable until released/);
  assert.doesNotMatch(text(render()), /Session History|View charger details|Reserve for later/);
});
