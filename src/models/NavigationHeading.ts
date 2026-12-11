import { distanceMetres, routeProgress, type RoutePoint } from './RouteProgress';

export type HeadingFix = { heading?: number | null; speed?: number | null; accuracy?: number | null; timestamp?: number };
export function validHeading(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 360;
}
export function headingDifference(from: number, to: number) {
  return ((to - from + 540) % 360) - 180;
}
export function travelHeading(fix: HeadingFix | null | undefined, now = Date.now()): number | null {
  return fix && validHeading(fix.heading) && typeof fix.speed === 'number' && Number.isFinite(fix.speed) && fix.speed >= 1.5
    && typeof fix.accuracy === 'number' && fix.accuracy >= 0 && fix.accuracy <= 50
    && typeof fix.timestamp === 'number' && now - fix.timestamp >= 0 && now - fix.timestamp <= 5000
    ? fix.heading % 360 : null;
}
export function compassHeading(value: { trueHeading: number; magHeading: number; accuracy: number }): number | null {
  if (!Number.isFinite(value.accuracy) || value.accuracy < 2) return null;
  // Only true north matches the map; never present magnetic north as an exact road bearing.
  return validHeading(value.trueHeading) ? value.trueHeading % 360 : null;
}
export function routeBearing(path: RoutePoint[], position: RoutePoint): number | null {
  const remaining = routeProgress(path, position)?.remainingPath;
  if (!remaining?.length) return null;
  const start = remaining[0];
  const ahead = remaining.find(point => distanceMetres(start, point) >= 10)
    ?? remaining.find(point => distanceMetres(start, point) >= 1);
  if (!ahead) return null;
  const rad = Math.PI / 180;
  const longitude = (ahead.longitude - start.longitude) * rad;
  const bearing = (Math.atan2(Math.sin(longitude) * Math.cos(ahead.latitude * rad),
    Math.cos(start.latitude * rad) * Math.sin(ahead.latitude * rad)
      - Math.sin(start.latitude * rad) * Math.cos(ahead.latitude * rad) * Math.cos(longitude)) / rad + 360) % 360;
  return Number.isFinite(bearing) ? bearing : null;
}
export function routeFacingHint(path: RoutePoint[], position: RoutePoint, heading: number | null): string | null {
  if (heading === null) return null;
  const remaining = routeProgress(path, position)?.remainingPath;
  if (!remaining?.length) return null;
  const start = remaining[0];
  const ahead = remaining.find(point => distanceMetres(start, point) >= 15);
  if (!ahead) return null;
  const rad = Math.PI / 180;
  const longitude = (ahead.longitude - start.longitude) * rad;
  const bearing = (Math.atan2(Math.sin(longitude) * Math.cos(ahead.latitude * rad),
    Math.cos(start.latitude * rad) * Math.sin(ahead.latitude * rad)
      - Math.sin(start.latitude * rad) * Math.cos(ahead.latitude * rad) * Math.cos(longitude)) / rad + 360) % 360;
  const difference = headingDifference(heading, bearing);
  if (Math.abs(difference) < 45) return null;
  if (Math.abs(difference) >= 135) return 'Route direction: behind you';
  return difference > 0 ? 'Route direction: to your right' : 'Route direction: to your left';
}
