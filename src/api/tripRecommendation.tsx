import axios from "axios";

const tripRecommendation = axios.create({
  baseURL: 'https://fyp-api-br21.onrender.com',
  timeout: 10000,
});

export default tripRecommendation;