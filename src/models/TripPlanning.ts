type Coordinate = { latitude: number; longitude: number };
const validCoordinate = (p: Coordinate) => p && Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90
  && Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180;

export function recommendationPayload(start: Coordinate, end: Coordinate, battery: unknown, currentSoc: number, targetSoc: number) {
  const capacity = typeof battery === 'number' || typeof battery === 'string' ? Number(battery) : NaN;
  if (!Number.isFinite(capacity) || capacity <= 0) throw new Error('This vehicle has no valid battery capacity. Please select another vehicle.');
  if (!validCoordinate(start) || !validCoordinate(end)) throw new Error('Could not find valid coordinates for these locations.');
  if (![currentSoc, targetSoc].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) throw new Error('Battery percentages must be between 0 and 100.');
  return {
    start_lat: Number(start.latitude.toFixed(6)), start_lng: Number(start.longitude.toFixed(6)),
    end_lat: Number(end.latitude.toFixed(6)), end_lng: Number(end.longitude.toFixed(6)),
    current_soc: Math.round(currentSoc), target_soc: Math.round(targetSoc),
    battery_capacity_kwh: capacity,
  };
}
export function tripNavigationPoints(points: Coordinate[]) {
  if (points.length < 2 || !points.every(validCoordinate)) throw new Error('This saved trip has incomplete locations. Please plan it again.');
  return { origin: points[0], destination: points[points.length - 1], charger: points.length > 2 ? points[1] : null };
}

export function requireUsableRecommendation(data: any) {
  const trip = data?.trip;
  const coordinate = (p: any) => ({ latitude: p?.lat, longitude: p?.lng });
  if (data?.arrivalOnly === true && trip && validCoordinate(coordinate(trip.origin)) && validCoordinate(coordinate(trip.destination))
    && ['local', 'ocpi'].includes(trip.destination.charger?.source) && typeof trip.destination.charger?.id === 'string'
    && trip.total_distance_km === 0 && trip.total_duration_min === 0) return data;
  if (!trip || !validCoordinate(coordinate(trip.origin)) || !validCoordinate(coordinate(trip.destination))
    || typeof trip.polyline !== 'string' || !trip.polyline.trim()
    || !Number.isFinite(trip.total_distance_km) || trip.total_distance_km <= 0
    || !Number.isFinite(trip.total_duration_min) || trip.total_duration_min <= 0) {
    throw new Error('The trip-planning service could not return a usable driving route. Try different locations or try again later.');
  }
  return data;
}
