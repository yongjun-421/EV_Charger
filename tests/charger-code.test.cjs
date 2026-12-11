const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, mocks = {}, extra = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, AbortController, setTimeout, clearTimeout, ...extra,
    require(name) { if (!(name in mocks)) throw Error(name); return mocks[name]; } });
  return module.exports;
}
const roaming = load('src/services/RoamingService.ts', { '../api/client': {} });
const station = { id: '12345678-1234-4234-8234-123456789abc', name: 'Simulated arrival charger', address: 'Demo road',
  operator: 'Simulated network', latitude: 3, longitude: 101, connectors: [],
  is_simulated: true, stale: false, synced_at: null, warning: null };
const connector = 'a'.repeat(64);
function service(post) {
  return load('src/services/ChargerCodeService.ts', { '../api/client': { post }, './RoamingService': roaming });
}
const codes = service(() => { throw Error('No request expected'); });
const flush = () => new Promise(resolve => setImmediate(resolve));

test('QR lookup uses one fixed member endpoint and validates local and simulated response identities', async () => {
  const calls = [];
  let data = { source: 'ocpi', station, connector_id: connector };
  const feature = service(async (...args) => { calls.push(args); return { data: { data } }; });
  const signal = new AbortController().signal;
  const result = await feature.resolveChargerCode(' FYP-OCPI:MY:SIM:DEMO-ARRIVAL:Arrival-CCS:1 ', signal);
  assert.equal(calls[0][0], '/charging/resolve-code');
  assert.equal(calls[0][1].code, 'FYP-OCPI:MY:SIM:DEMO-ARRIVAL:Arrival-CCS:1');
  assert.equal(calls[0][2].signal, signal);
  assert.equal(calls[0][2].timeout, 15000);
  assert.equal(result.station.id, station.id); assert.equal(result.connectorId, connector);
  data = { source: 'local', charger_id: '12' };
  assert.equal((await feature.resolveChargerCode('https://example.test/12')).chargerId, '12');
  for (const invalid of [
    { source: 'local', charger_id: '0' }, { source: 'local', charger_id: '../12' }, { source: 'local', charger_id: 12 },
    { source: 'ocpi', station: { ...station, is_simulated: false }, connector_id: connector },
    { source: 'ocpi', station: { ...station, id: 'not-a-location-id' }, connector_id: connector },
    { source: 'ocpi', station, connector_id: 'not-a-connector' }, { source: 'unknown' },
  ]) { data = invalid; await assert.rejects(feature.resolveChargerCode('code'), /Invalid charger response/); }
});

test('empty, oversized and control-character codes fail before requesting the backend', async () => {
  for (const invalid of [null, 12, '', '  ', 'x'.repeat(513), '12\0bad', '12\nbad']) {
    await assert.rejects(codes.resolveChargerCode(invalid), /charger code/);
  }
  assert.equal(codes.cleanChargerCode('  12  '), '12');
});

function hooks() {
  const slots = [], effects = []; let cursor, effectCursor;
  return {
    begin() { cursor = effectCursor = 0; },
    close() { effects.forEach(effect => effect?.cleanup?.()); },
    api: {
      useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial;
        return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
      useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
      useEffect(fn, deps) { const i = effectCursor++, old = effects[i];
        if (!old || deps.some((dep, j) => dep !== old.deps[j])) { old?.cleanup?.(); effects[i] = { deps, cleanup: fn() }; } },
      useMemo(fn) { return fn(); }, useCallback(fn) { return fn; },
    },
  };
}
function scanner() {
  const h = hooks(), requests = [], pushes = [];
  const feature = load('src/viewModels/useChargerScanner.ts', {
    react: h.api, 'expo-router': { router: { push: value => pushes.push(value) } },
    '../services/ChargerCodeService': { ...codes, resolveChargerCode: (code, signal) => new Promise((resolve, reject) => requests.push({ code, signal, resolve, reject })) },
  });
  return { requests, pushes, close: h.close,
    render(token = 'A', enabled = true) { h.begin(); return feature.useChargerScanner(token, enabled); } };
}

test('duplicate camera callbacks open one verified charger and never start charging', async () => {
  const h = scanner();
  try {
    h.render();
    const pending = h.render().open('FYP-OCPI:MY:SIM:DEMO-ARRIVAL');
    await h.render().open('duplicate');
    assert.equal(h.requests.length, 1);
    h.requests[0].resolve({ source: 'ocpi', station, connectorId: connector });
    assert.equal(await pending, true);
    assert.equal(h.pushes.length, 1);
    assert.equal(h.pushes[0].pathname, '/partnerCharger');
    assert.equal(h.pushes[0].params.connectorId, connector);
    assert.equal(JSON.parse(h.pushes[0].params.station).id, station.id);
    await h.render().open('duplicate after navigation');
    assert.equal(h.requests.length, 1, 'the camera stays paused until the scanner is reopened');
    h.render('A', false); h.render();
    const local = h.render().open('12');
    h.requests[1].resolve({ source: 'local', chargerId: '12' }); await local;
    assert.equal(h.pushes[1].pathname, '/activate');
    assert.equal(h.pushes[1].params.chargerId, '12');
  } finally { h.close(); }
});

test('lookup failures allow retry and unsigned or invalid scans cannot navigate', async () => {
  const h = scanner();
  try {
    h.render(null); await h.render(null).open('12');
    assert.match(h.render(null).error, /sign in/);
    h.render(); await h.render().open('');
    assert.equal(h.requests.length, 0);
    const pending = h.render().open('bad-code');
    h.requests[0].reject({ response: { status: 404 } }); await pending;
    assert.match(h.render().error, /could not be found/);
    assert.equal(h.render().busy, false);
    const retry = h.render().open('12');
    h.requests[1].resolve({ source: 'local', chargerId: '12' }); await retry;
    assert.equal(h.pushes.length, 1);
  } finally { h.close(); }
});

test('blur, background, account changes and unmount abort lookups and ignore late responses', async () => {
  for (const change of [h => h.render('A', false), h => h.render('B'), h => h.close()]) {
    const h = scanner();
    try {
      h.render(); const pending = h.render().open('12');
      change(h);
      assert.equal(h.requests[0].signal.aborted, true);
      h.requests[0].resolve({ source: 'local', chargerId: '12' }); await pending;
      assert.equal(h.pushes.length, 0);
    } finally { h.close(); }
  }
});

test('delayed camera callbacks cannot begin a lookup after blur or an account switch', async () => {
  const h = scanner();
  try {
    h.render(); const previous = h.render().open;
    h.render('A', false); await previous('12');
    h.render('B'); await previous('12');
    assert.equal(h.requests.length, 0);
  } finally { h.close(); }
});

function find(node, predicate) {
  if (!node || typeof node !== 'object') return null;
  if (predicate(node)) return node;
  for (const child of [node.props?.children].flat(Infinity)) { const found = find(child, predicate); if (found) return found; }
  return null;
}
const jsx = (type, props) => ({ type, props });

test('manual entry submits the complete code only on Open charger and pauses the camera while typing', () => {
  const h = hooks(), opens = [];
  let scannerError = '';
  const screen = load('app/(tabs)/qr.tsx', {
    react: h.api, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { ActivityIndicator: 'Spinner', Text: 'Text', TouchableOpacity: 'Button', View: 'View',
      Keyboard: { dismiss() {} }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    '@react-navigation/native': { useIsFocused: () => true },
    '~/components/Camera': 'Camera', '~/context/AuthContext': { useAuth: () => ({ token: 'A' }) },
    '~/viewModels/useChargerScanner': { useChargerScanner: () => ({ busy: false, error: scannerError,
      reset: () => { scannerError = ''; }, open: code => opens.push(code) }) },
    '@gorhom/bottom-sheet': { BottomSheetModal: 'Sheet', BottomSheetView: 'SheetView', BottomSheetModalProvider: 'Provider',
      BottomSheetTextInput: 'Input', BottomSheetBackdrop: 'Backdrop' },
    'react-native-gesture-handler': { GestureHandlerRootView: 'Root' },
  }).default;
  const render = () => { h.begin(); return screen(); };
  try {
    const tree = render();
    find(tree, node => node.type === 'Button' && node.props.children?.props?.children === 'Enter charger code').props.onPress();
    assert.equal(find(render(), node => node.type === 'Camera').props.enabled, false);
    const input = find(render(), node => node.type === 'Input');
    input.props.onChangeText('FYP-OCPI:MY:SIM:DEMO-ARRIVAL:Arrival-CCS:1');
    assert.equal(opens.length, 0, 'typing seven characters must not submit a partial code');
    find(render(), node => node.type === 'Button' && node.props.children?.props?.children === 'Open charger').props.onPress();
    assert.equal(opens[0], 'FYP-OCPI:MY:SIM:DEMO-ARRIVAL:Arrival-CCS:1');
    assert.equal(input.props.autoCapitalize, 'none');
    find(render(), node => node.type === 'Sheet').props.onChange(-1);
    scannerError = 'Unknown charger';
    assert.equal(find(render(), node => node.type === 'Camera').props.enabled, false, 'failed codes cannot repeatedly scan themselves');
    find(render(), node => node.type === 'Button' && node.props.children?.props?.children === 'Scan again').props.onPress();
    assert.equal(find(render(), node => node.type === 'Camera').props.enabled, true);
  } finally { h.close(); }
});

test('camera unmounts its native preview when disabled and suppresses repeated detections', () => {
  const h = hooks(), scans = [], timers = new Map(); let counter = 0;
  const camera = load('src/components/Camera.tsx', {
    react: h.api, 'react/jsx-runtime': { jsx, jsxs: jsx },
    'expo-camera': { CameraView: 'NativeCamera', useCameraPermissions: () => [{ granted: true }, () => {}] },
    'react-native': { Button: 'Button', Text: 'Text', TouchableOpacity: 'Touch', View: 'View',
      Vibration: { vibrate() {} }, StyleSheet: { create: value => value } },
  }, { setTimeout: callback => { const id = ++counter; timers.set(id, callback); return id; }, clearTimeout: id => timers.delete(id) }).default;
  const render = enabled => { h.begin(); return camera({ enabled, onReadCode: code => scans.push(code) }); };
  try {
    assert.equal(find(render(false), node => node.type === 'NativeCamera'), null);
    const preview = find(render(true), node => node.type === 'NativeCamera');
    preview.props.onBarcodeScanned({ data: '12' }); preview.props.onBarcodeScanned({ data: '12' });
    assert.equal(scans.length, 1);
    render(false);
    preview.props.onBarcodeScanned({ data: '12' });
    assert.equal(scans.length, 1, 'a delayed native callback cannot scan while disabled');
    assert.equal(timers.size, 0, 'disabling releases the scan timer');
  } finally { h.close(); }
});
