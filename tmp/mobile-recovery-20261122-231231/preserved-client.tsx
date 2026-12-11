
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const localhost = '192.168.100.208';

const apiClient = axios.create({
  baseURL: `http://${localhost}:8000/api/mobile`,
  timeout: 10000,
});

apiClient.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('user_token');
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, error => Promise.reject(error));

export default apiClient;
