const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadModule(file, mocks) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  const module = { exports: {} };
  vm.runInNewContext(outputText, {
    module, exports: module.exports, console,
    require(name) {
      if (!(name in mocks)) throw new Error(`Missing mock: ${name}`);
      return mocks[name];
    },
  }, { filename: file });
  return module.exports;
}

test('login persists credentials before exposing the authenticated state', async () => {
  const events = [];
  const react = {
    createContext: () => ({ Provider: 'provider' }),
    useState: (initial) => [initial, () => events.push('state')],
    useEffect: () => {},
    createElement: (type, props) => ({ type, props }),
  };
  const { AuthProvider } = loadModule('src/context/AuthContext.tsx', {
    react,
    'expo-secure-store': {
      async setItemAsync(key) { await Promise.resolve(); events.push(key); },
    },
    'expo-router': { router: { replace: () => events.push('navigate') } },
    '~/api/client': {},
  });
  const provider = AuthProvider({ children: null });
  await provider.props.value.login({ id: 42 }, 'test-session');
  assert.ok(events.indexOf('user_token') < events.indexOf('state'));
  assert.ok(events.indexOf('user_info') < events.indexOf('state'));
  assert.equal(events.at(-1), 'navigate');
});

test('push notifications do not start until both the user and session are available', async () => {
  const syncs = [];
  let effectDependencies;
  const firebase = () => ({
    getInitialNotification: async () => null,
    onMessage: () => () => {},
    onNotificationOpenedApp: () => () => {},
  });
  const { usePushNotifications } = loadModule('src/utils/usePushNotification.tsx', {
    react: { useEffect: (callback, deps) => { effectDependencies = deps; callback(); } },
    '@react-native-firebase/messaging': firebase,
    'expo-notifications': {},
    '~/utils/storage': { saveNotification: () => {} },
    '~/services/notificationService': { syncDeviceToken: async (...args) => syncs.push(args) },
  });
  usePushNotifications(undefined, null);
  usePushNotifications(42, null);
  assert.equal(syncs.length, 0);
  usePushNotifications(42, 'session-one');
  usePushNotifications(42, 'session-two');
  assert.deepEqual(syncs, [[42, 'session-one'], [42, 'session-two']]);
  assert.equal(effectDependencies[1], 'session-two');
  await Promise.resolve();
});

test('the same device token is synced for each signed-in account', async () => {
  const requests = [];
  let tokenRequests = 0;
  const firebase = () => ({
    hasPermission: async () => 1,
    getToken: async () => { tokenRequests++; return 'same-device-token'; },
  });
  firebase.AuthorizationStatus = { AUTHORIZED: 1, PROVISIONAL: 2 };
  const { syncDeviceToken } = loadModule('src/services/notificationService.tsx', {
    '@react-native-firebase/messaging': firebase,
    'expo-device': { isDevice: true },
    'react-native': { Platform: { OS: 'android' }, Alert: {}, Linking: {} },
    '~/api/client': { post: async (...args) => requests.push(args) },
    'expo-notifications': { AndroidImportance: { MAX: 5 }, setNotificationChannelAsync: async () => {} },
  });
  await syncDeviceToken(42, null);
  assert.equal(tokenRequests, 0);
  await syncDeviceToken(42, 'first-session');
  await syncDeviceToken(43, 'second-session');
  assert.equal(requests.length, 2);
  assert.equal(requests[0][0], '/store-device-token');
  assert.equal(requests[1][1].device_token, 'same-device-token');
  assert.equal(requests[0][2].headers.Authorization, 'Bearer first-session');
  assert.equal(requests[1][2].headers.Authorization, 'Bearer second-session');
});
