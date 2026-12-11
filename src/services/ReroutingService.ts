import polyline from '@mapbox/polyline';
import apiClient from '../api/client';
import { distanceMetres, routeProgress, type RoutePoint } from '../models/RouteProgress';
import { parseGuidance, type NavigationGuidance } from '../models/NavigationGuidance';

export type NavigationDirections = { path: RoutePoint[]; guidance: NavigationGuidance | null; durationSeconds: number };

const validPoint = (point: RoutePoint) => point && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90
  && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;

export async function requestNavigationRoute(points: RoutePoint[], signal?: AbortSignal): Promise<NavigationDirections> {
  if (points.length < 2 || points.length > 3 || !points.every(validPoint)) throw new Error('The route locations are unavailable.');
  const response = await apiClient.post('/trips/directions', { points }, { timeout: 20000, signal });
  const route = response.data?.data;
  if (!route || typeof route.polyline !== 'string' || !route.polyline.length || route.polyline.length > 500000
    || !Number.isFinite(route.distance_m) || route.distance_m <= 0 || !Number.isFinite(route.duration_s) || route.duration_s <= 0) {
    throw new Error('The road service returned incomplete directions.');
  }
  const path = polyline.decode(route.polyline).map(([latitude, longitude]) => ({ latitude, longitude }));
  if (path.length < 2 || path.length > 50000 || !path.every(validPoint)
    || distanceMetres(points[0], path[0]) > 150 || distanceMetres(points[points.length - 1], path[path.length - 1]) > 1100
    || points.some((point, index) => (routeProgress(path, point)?.offRoute ?? Infinity) > (index === 0 ? 150 : 1100))) {
    throw new Error('The updated road route does not match your current position and destination.');
  }
  return { path, guidance: parseGuidance(route.guidance, path), durationSeconds: route.duration_s };
}
