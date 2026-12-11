const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, mocks = {}, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { module, exports: module.exports, ...globals,
    require(name) { if (name in mocks) return mocks[name]; throw Error(name); } });
  return module.exports;
}
const urls = load('src/api/apiBaseUrl.ts');
const clock = load('src/api/apiClock.ts', { '../models/ChargingProximity': require('./helpers/charging-proximity.cjs') });

test('local API follows Expo when the computer Wi-Fi address changes', () => {
  for (const host of ['192.168.100.208', '192.168.100.239', '10.1.2.3', '172.16.1.2', '172.31.1.2']) {
    assert.equal(urls.resolveApiBaseUrl(host + ':8081'), `http://${host}:8000/api/mobile`);
  }
  assert.equal(urls.resolveApiBaseUrl('http://192.168.100.239:8081'), 'http://192.168.100.239:8000/api/mobile');
});

test('explicit backend URLs take priority and Expo tunnels do not receive API authentication', () => {
  assert.equal(urls.resolveApiBaseUrl('192.168.100.239:8081', ' https://api.example.test/api/mobile/ '), 'https://api.example.test/api/mobile');
  for (const host of [undefined, 'project.exp.direct:8081', '172.32.1.2:8081', '192.168.100.999:8081', '127.0.0.1:8081'])
    assert.equal(urls.resolveApiBaseUrl(host), 'http://192.168.100.239:8000/api/mobile');
  for (const invalid of ['file:///api', 'javascript:alert(1)', 'http://bad host/api'])
    assert.throws(() => urls.resolveApiBaseUrl('192.168.100.239:8081', invalid), /HTTP or HTTPS/);
});

test('the app client connects to the current Expo host and keeps secure authentication headers', async () => {
  let settings, intercept;
  load('src/api/client.tsx', {
    axios: { create: options => { settings = options; return { interceptors: { request: { use: fn => { intercept = fn; } }, response: { use() {} } } }; } },
    'expo-secure-store': { getItemAsync: async key => key === 'user_token' ? 'test-login-token' : null },
    'expo-constants': { expoConfig: { hostUri: '192.168.100.239:8081' } }, './apiBaseUrl': urls, './apiClock': clock,
  }, { process: { env: {} } });
  assert.equal(settings.baseURL, 'http://192.168.100.239:8000/api/mobile');
  const request = await intercept({ headers: {} });
  assert.equal(request.headers.Authorization, 'Bearer test-login-token');
});

test('a notification token network failure stays nonfatal and does not log device or login tokens', async () => {
  const logs = [], warnings = [], errors = [];
  const firebase = () => ({ hasPermission: async () => 1, getToken: async () => 'test-notification-token' });
  firebase.AuthorizationStatus = { AUTHORIZED: 1, PROVISIONAL: 2 };
  const service = load('src/services/notificationService.tsx', {
    '@react-native-firebase/messaging': firebase, 'expo-device': { isDevice: true },
    'react-native': { Platform: { OS: 'android' }, Alert: {}, Linking: {} },
    'expo-notifications': { AndroidImportance: { MAX: 5 }, setNotificationChannelAsync: async () => {} },
    '~/api/client': { post: async () => { throw Error('Network Error'); } },
  }, { console: { log: (...args) => logs.push(args), warn: (...args) => warnings.push(args), error: (...args) => errors.push(args) } });
  await service.syncDeviceToken(7, 'test-login-token');
  assert.equal(errors.length, 0); assert.equal(warnings.length, 1);
  assert.doesNotMatch(JSON.stringify([...logs, ...warnings]), /test-notification-token|test-login-token/);
});
