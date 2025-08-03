import axios from 'axios';


const apiClient = axios.create({
  baseURL: 'https://ad77c1b85fec.ngrok-free.app/api', // Need to replace with ngrok URL, every time it changes
  timeout: 10000, // 10-second timeout
});


export default apiClient;

