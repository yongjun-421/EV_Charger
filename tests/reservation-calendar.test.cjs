const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, Date, require(name) { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
function hooks() {
  const slots = [], effects = []; let cursor = 0, effectCursor = 0;
  return { begin() { cursor = effectCursor = 0; }, api: {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
      return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useCallback(fn, deps) { const i = cursor++; if (!(i in slots) || deps.some((value, j) => value !== slots[i].deps[j])) slots[i] = { fn, deps }; return slots[i].fn; },
    useEffect(fn, deps) { const i = effectCursor++; if (!effects[i] || deps.some((value, j) => value !== effects[i].deps[j])) {
      effects[i]?.cleanup?.(); effects[i] = { deps, cleanup: fn() };
    } },
  } };
}
function pickerHarness(os) {
  const h = hooks(), jsx = (type, props) => ({ type, props });
  const picker = load('src/components/ReservationDateTimePicker.tsx', {
    react: h.api, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { Platform: { OS: os } },
    '@react-native-community/datetimepicker': 'NativePicker',
  }).default;
  return props => { h.begin(); return picker(props).props; };
}

for (const mode of ['date', 'time']) test(`Android ${mode} picker keeps its position through availability refreshes`, () => {
  const render = pickerHarness('android'), callbacks = [];
  const initial = new Date(2026, 10, 23, 12, 30), chosen = new Date(2026, 11, 15, 15, 45);
  let previous, opens = 0, displayed;
  // These are the open/update dependencies of the installed Android picker.
  const nativeRender = props => {
    if (!previous || props.onChange !== previous.onChange || props.value.getTime() !== previous.value.getTime() || props.mode !== previous.mode) {
      opens++; displayed = props.value;
    }
    previous = props;
  };
  let props = render({ mode, value: initial, minimumDate: initial, onChange: () => callbacks.push('old') });
  const first = props;
  nativeRender(props); displayed = chosen; // User browses an unconfirmed month/time.
  for (let poll = 1; poll <= 5; poll++) {
    props = render({ mode, value: new Date(initial.getTime() + (mode === 'time' ? poll * 5000 : 0)),
      minimumDate: new Date(initial.getTime() + poll * 5000), onChange: (_event, date) => callbacks.push({ poll, date }) });
    nativeRender(props);
    assert.equal(props.onChange, first.onChange);
    assert.equal(props.minimumDate, first.minimumDate);
  }
  assert.equal(opens, 1, 'polling must not reopen/update the native dialog');
  assert.equal(displayed, chosen, 'the unconfirmed calendar month/time must remain visible');
  assert.equal(props.minimumDate.getHours(), 0);
  props.onChange({ type: 'set' }, chosen);
  assert.equal(callbacks.length, 1); assert.equal(callbacks[0].poll, 5); assert.equal(callbacks[0].date, chosen);
});

test('iOS picker remains controlled while its native callback stays stable', () => {
  const render = pickerHarness('ios');
  const first = render({ mode: 'date', value: new Date(2026, 10, 23), onChange() {} });
  const selected = new Date(2026, 11, 15);
  const second = render({ mode: 'date', value: selected, onChange() {} });
  assert.equal(second.value, selected); assert.equal(second.onChange, first.onChange);
});

test('local bookings submit the selected phone calendar date instead of the previous UTC date', async () => {
  const h = hooks(), requests = [], user = { id: 1 };
  const feature = load('src/viewModels/ReservationViewModel.tsx', {
    react: h.api, 'expo-router': { useLocalSearchParams: () => ({ stationId: '1427' }), useRouter: () => ({ back() {} }) },
    '~/context/AuthContext': { useAuth: () => ({ user, token: 'member' }) }, '@react-navigation/native': { useIsFocused: () => true },
    './useReservationAvailability': { useReservationAvailability: () => ({ loading: false, error: '', isReserved: () => false, refresh() {} }) },
    '~/api/client': { get: async () => ({ data: { chargers: [{ id: 1105 }] } }),
      post: async (path, body) => { requests.push({ path, body }); return { status: 201 }; } },
  });
  const render = () => { h.begin(); return feature.useReserveViewModel(); };
  render(); await new Promise(resolve => setImmediate(resolve));
  class MalaysianMidnight extends Date {
    constructor() { super('2026-12-01T16:00:00Z'); }
    getFullYear() { return 2026; } getMonth() { return 11; } getDate() { return 2; }
  }
  const selected = new MalaysianMidnight();
  render().handleDateChange({ type: 'set' }, selected);
  render().handleStartTimeChange({ type: 'set' }, new Date(2026, 11, 2, 10));
  render().handleEndTimeChange({ type: 'set' }, new Date(2026, 11, 2, 11));
  render().handleBaySelection(0);
  await render().submitReservation();
  assert.equal(requests[0].path, '/reservations'); assert.equal(requests[0].body.date, '2026-12-02');
  assert.equal(requests[0].body.start_time, '10:00'); assert.equal(requests[0].body.end_time, '11:00');
  assert.equal(render().modalVisible, true);
});
