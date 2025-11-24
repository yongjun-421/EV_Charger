import axios from "axios";

const tripRecommendation = axios.create({
  baseURL: 'https://fyp-api-br21.onrender.com/recommendations',
  timeout: 10000,
});

export default tripRecommendation;