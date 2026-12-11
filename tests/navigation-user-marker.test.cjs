const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, require: name => { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const progress = load('src/models/RouteProgress.ts', {});
const heading = load('src/models/NavigationHeading.ts', { './RouteProgress': progress });
const marker = load('src/components/NavigationUserMarker.tsx', {
  react: {}, 'react/jsx-runtime': { jsx: (type, props, key) => ({ type, props, key }) },
  'react-native-maps': { Marker: 'Marker' }, '../models/NavigationHeading': heading,
  '../../assets/navigation-arrow.png': 'arrow-image', '../../assets/gps-position.png': 'dot-image',
}).default;
const origin = { latitude: 3, longitude: 101 };
const path = [origin, { latitude: 3, longitude: 101.01 }];

test('navigation shows an arrow along the route when slow or simulated GPS has no reliable heading', () => {
  const coordinate = { latitude: 3.00001, longitude: 101.001 };
  const view = marker({ coordinate, heading: null, active: true, path });
  assert.equal(view.props.image, 'arrow-image');
  assert.ok(Math.abs(view.props.rotation - 90) < 0.01);
  assert.equal(view.props.coordinate, coordinate, 'do not move the GPS position onto a different road');
  assert.match(view.props.title, /route direction/);
  assert.equal(view.props.tracksViewChanges, false);
});

test('a measured heading overrides route direction and marker mode changes remount the native image only once', () => {
  const options = { coordinate: origin, heading: null, active: true, path };
  const fallback = marker(options), measured = marker({ ...options, heading: 270 });
  assert.equal(measured.props.rotation, 270);
  assert.equal(measured.key, fallback.key);
  const dot = marker({ ...options, active: false });
  assert.equal(dot.props.image, 'dot-image'); assert.notEqual(dot.key, fallback.key);
  assert.equal(marker({ ...options, heading: 0 }).props.rotation, 0);
});

test('unknown heading off route or without a usable route remains nondirectional rather than falsely pointing north', () => {
  const options = { coordinate: origin, heading: null, active: true, path };
  for (const change of [{ offRoute: true }, { path: [] }, { path: [origin, origin] }])
    assert.equal(marker({ ...options, ...change }).props.image, 'dot-image');
  assert.equal(heading.routeBearing(path, path[1]), null);
});
