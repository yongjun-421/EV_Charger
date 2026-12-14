
import axios, { type AxiosResponse } from 'axios';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { resolveApiBaseUrl } from './apiBaseUrl';
import { ApiClock } from './apiClock';

const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(Constants.expoConfig?.hostUri, process.env.EXPO_PUBLIC_API_URL),
  timeout: 10000,
});
const clock = new ApiClock();
const requestTimes = new WeakMap<object, number>();

export const apiNow = (phoneNow = Date.now()): number => clock.now(phoneNow);

apiClient.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('user_token');
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const startedAt = Date.now();
  if (['/roaming/sessions', '/roaming/rfid/sessions', '/charging-sessions/start'].includes(config.url ?? '') && config.method?.toLowerCase() === 'post'
    && config.data?.driver_location) {
    config.data = { ...config.data, driver_location: clock.chargingFix(config.data.driver_location, startedAt) };
  }
  requestTimes.set(config, startedAt);
  return config;
}, error => Promise.reject(error));

const observeClock = (response: AxiosResponse) => {
  const startedAt = requestTimes.get(response.config);
  if (startedAt !== undefined) {
    clock.observe(response.headers.date, startedAt, Date.now());
    requestTimes.delete(response.config);
  }
};
apiClient.interceptors.response.use(response => {
  observeClock(response);
  return response;
}, error => {
  if (error.response) observeClock(error.response);
  return Promise.reject(error);
});

export default apiClient;
