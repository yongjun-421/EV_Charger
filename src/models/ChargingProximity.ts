import { distanceMetres, type RoutePoint } from './RouteProgress';
export type ChargingFix = RoutePoint & { accuracy: number; timestamp: number };
export const CHARGING_RADIUS_METRES = 100;
export function chargingPoint(value: { latitude?: unknown; longitude?: unknown } | null | undefined): RoutePoint | null {
  if (!value || ![value.latitude, value.longitude].every(n => typeof n === 'number' || (typeof n === 'string' && !!n.trim()))) return null;
  const latitude = Number(value.latitude), longitude = Number(value.longitude);
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? { latitude, longitude } : null;
}
export function chargingFixError(fix: ChargingFix | null, now = Date.now()): string {
  if (!fix || !chargingPoint(fix)) return 'Waiting for your current location.';
  if (typeof fix.accuracy !== 'number' || !Number.isFinite(fix.accuracy) || fix.accuracy < 0 || fix.accuracy > 50)
    return 'GPS accuracy is too low. Move to an open area and check your location again.';
  if (!Number.isFinite(fix.timestamp) || now - fix.timestamp > 15000 || fix.timestamp - now > 5000)
    return 'Your location reading is out of date. Check your current location again.';
  return '';
}
export function chargingProximity(target: RoutePoint | null, fix: ChargingFix | null, now = Date.now()) {
  const point = chargingPoint(target);
  const fixError = chargingFixError(fix, now);
  const distance = point && fix && !fixError ? distanceMetres(point, fix) : null;
  const reason = !point ? 'The charger location is unavailable. Choose another charger.' : fixError
    || (distance !== null && distance > CHARGING_RADIUS_METRES ? 'You must be within 100 metres of this charger to start charging.' : '');
  return { distance, blockReason: reason };
}
