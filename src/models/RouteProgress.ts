export type RoutePoint = { latitude: number; longitude: number };
const radians = (degrees: number) => degrees * Math.PI / 180;

export function distanceMetres(a: RoutePoint, b: RoutePoint): number {
  const latitude = radians(b.latitude - a.latitude);
  const longitude = radians(b.longitude - a.longitude);
  const h = Math.sin(latitude / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(longitude / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}

export function routeProgress(path: RoutePoint[], position: RoutePoint) {
  if (path.length < 2) return null;
  let total = 0;
  let travelled = 0;
  let closest = Infinity;
  let closestPoint = path[0];
  let nextPointIndex = 1;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const scale = Math.cos(radians(position.latitude));
    const ax = (a.longitude - position.longitude) * scale;
    const ay = a.latitude - position.latitude;
    const dx = (b.longitude - a.longitude) * scale;
    const dy = b.latitude - a.latitude;
    const lengthSquared = dx * dx + dy * dy;
    const fraction = lengthSquared ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared)) : 0;
    const projected = { latitude: a.latitude + fraction * (b.latitude - a.latitude),
      longitude: a.longitude + fraction * (b.longitude - a.longitude) };
    const offset = distanceMetres(position, projected);
    const length = distanceMetres(a, b);
    if (offset < closest) {
      closest = offset;
      travelled = total + length * fraction;
      closestPoint = projected;
      nextPointIndex = fraction === 1 ? i + 1 : i;
    }
    total += length;
  }
  return { travelled, remaining: Math.max(0, total - travelled), offRoute: closest,
    remainingPath: [closestPoint, ...path.slice(nextPointIndex)] };
}
