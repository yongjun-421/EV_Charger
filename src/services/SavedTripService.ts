import apiClient from '../api/client';
import { requireUsableRecommendation } from '../models/TripPlanning';

export async function getSavedTripRoute(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('This saved trip is unavailable. Refresh previous trips and try again.');
  const response = await apiClient.get(`/trips/${id}/route`, { timeout: 20000 });
  const data = requireUsableRecommendation(response.data);
  if (data.saved_trip_id !== id || !Number.isSafeInteger(data.vehicle_id) || data.vehicle_id <= 0) {
    throw new Error('Could not verify the saved route. Refresh previous trips and try again.');
  }
  return data;
}
