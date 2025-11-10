import axios from 'axios';


const apiClient = axios.create({
  baseURL: 'http://192.168.1.38:8000/api/mobile', // host ur laravel server using ur local ip address
  timeout: 10000, // 10-second timeout
});


export default apiClient;

