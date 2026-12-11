import { routeProgress, type RoutePoint } from './RouteProgress';

export type NavigationStep = RoutePoint & {
  distance_m: number; duration_s: number; name: string; type: string; modifier: string; exit: number | null;
  instruction?: string;
};
export type NavigationGuidance = {
  distance_m: number; duration_s: number;
  legs: { distance_m: number; duration_s: number; steps: NavigationStep[] }[];
};
const nonnegative = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

export function parseGuidance(value: any, path: RoutePoint[]): NavigationGuidance | null {
  if (!value || !nonnegative(value.distance_m) || value.distance_m <= 0 || !nonnegative(value.duration_s)
    || !Array.isArray(value.legs) || value.legs.length < 1 || value.legs.length > 2) return null;
  let count = 0;
  for (const leg of value.legs) {
    if (!leg || !nonnegative(leg.distance_m) || !nonnegative(leg.duration_s)
      || !Array.isArray(leg.steps) || leg.steps.length < 2) return null;
    for (const step of leg.steps) {
      if (++count > 5000 || !step || !nonnegative(step.distance_m) || !nonnegative(step.duration_s)
        || !Number.isFinite(step.latitude) || Math.abs(step.latitude) > 90
        || !Number.isFinite(step.longitude) || Math.abs(step.longitude) > 180
        || typeof step.name !== 'string' || step.name.length > 200
        || typeof step.type !== 'string' || !step.type || step.type.length > 40
        || typeof step.modifier !== 'string' || step.modifier.length > 30
        || (step.instruction !== undefined && (typeof step.instruction !== 'string' || step.instruction.length > 2000))
        || (step.exit !== null && (!Number.isSafeInteger(step.exit) || step.exit <= 0))
        || (routeProgress(path, step)?.offRoute ?? Infinity) > 100) return null;
    }
    if (leg.steps[0].type !== 'depart' || leg.steps[leg.steps.length - 1].type !== 'arrive'
      || Math.abs(leg.steps.reduce((sum: number, s: NavigationStep) => sum + s.distance_m, 0) - leg.distance_m) > Math.max(2, leg.steps.length * 0.2)
      || Math.abs(leg.steps.reduce((sum: number, s: NavigationStep) => sum + s.duration_s, 0) - leg.duration_s) > Math.max(2, leg.steps.length * 0.2)) return null;
  }
  if (Math.abs(value.legs.reduce((sum: number, leg: any) => sum + leg.distance_m, 0) - value.distance_m) > 3
    || Math.abs(value.legs.reduce((sum: number, leg: any) => sum + leg.duration_s, 0) - value.duration_s) > 3) return null;
  return value;
}

export function maneuverText(step: NavigationStep, chargingStop = false) {
  const road = step.name ? ` onto ${step.name}` : '';
  const direction = step.modifier;
  if (step.type === 'arrive') return chargingStop ? 'Arrive at the charging stop' : 'Arrive at your destination';
  if (step.instruction?.trim()) return step.instruction.trim();
  if (direction === 'uturn') return `Make a U-turn${road}`;
  if (step.type === 'roundabout' || step.type === 'rotary') return step.exit
    ? `At the roundabout, take exit ${step.exit}${road}` : 'Enter the roundabout';
  if (step.type === 'exit roundabout' || step.type === 'exit rotary') return `Exit the roundabout${road}`;
  if (step.type === 'merge') return `Merge${direction.includes('left') ? ' left' : direction.includes('right') ? ' right' : ''}${road}`;
  if (step.type === 'fork') return `Keep ${direction.includes('left') ? 'left' : direction.includes('right') ? 'right' : 'straight'}${road}`;
  if (step.type === 'on ramp' || step.type === 'off ramp') return `Take the ${step.type === 'off ramp' ? 'exit' : 'ramp'}${direction.includes('left') ? ' on the left' : direction.includes('right') ? ' on the right' : ''}${road}`;
  const prefix = step.type === 'roundabout turn' ? 'At the roundabout, ' : '';
  if (direction === 'sharp left' || direction === 'sharp right') return `${prefix}Turn sharply ${direction.split(' ')[1]}${road}`;
  if (direction === 'slight left' || direction === 'slight right') return `${prefix}Bear ${direction.split(' ')[1]}${road}`;
  if (direction === 'left' || direction === 'right') return `${prefix}Turn ${direction}${road}`;
  return step.name ? `Continue on ${step.name}` : 'Continue straight';
}

export type UpcomingTurn = { instruction: string; distance: number; icon: 'turn-left' | 'turn-right' | 'u-turn-left' | 'roundabout-left' | 'flag' | 'straight' };
export function guidanceProgress(guidance: NavigationGuidance | null, travelled: number, pathLength: number, chargingStop: boolean) {
  if (!guidance || pathLength <= 0) return { remainingSeconds: null, upcomingTurn: null };
  const targetLeg = chargingStop ? 0 : guidance.legs.length - 1;
  const targetDistance = guidance.legs.slice(0, targetLeg + 1).reduce((sum, leg) => sum + leg.distance_m, 0);
  const completed = Math.min(targetDistance, Math.max(0, travelled / pathLength * guidance.distance_m));
  let remainingSeconds = 0, offset = 0;
  let upcomingTurn: UpcomingTurn | null = null;
  for (const leg of guidance.legs.slice(0, targetLeg + 1)) {
    for (const step of leg.steps) {
      if (offset + step.distance_m > completed) remainingSeconds += step.duration_s
        * Math.min(1, (offset + step.distance_m - completed) / Math.max(step.distance_m, 0.01));
      // Keep the current maneuver visible until five metres past it. Intermediate
      // arrival/departure steps are not turns once the charging stop was passed.
      const finalArrival = step.type === 'arrive' && leg === guidance.legs[targetLeg];
      if (!upcomingTurn && offset >= completed - 5 && step.type !== 'depart'
        && (step.type !== 'arrive' || finalArrival)) {
        const icon = step.type === 'arrive' ? 'flag' : step.modifier === 'uturn' ? 'u-turn-left'
          : ['roundabout', 'rotary', 'exit roundabout', 'exit rotary'].includes(step.type) ? 'roundabout-left'
          : step.modifier.includes('left') ? 'turn-left' : step.modifier.includes('right') ? 'turn-right' : 'straight';
        upcomingTurn = { instruction: maneuverText(step, chargingStop), distance: Math.max(0, offset - completed), icon };
      }
      offset += step.distance_m;
    }
  }
  return { remainingSeconds: Math.max(0, remainingSeconds), upcomingTurn };
}

export function formatTravelTime(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`;
}

export function formatTurnDistance(metres: number) {
  if (metres <= 15) return 'Now';
  return metres >= 1000 ? `In ${(metres / 1000).toFixed(1)} km` : `In ${Math.max(20, Math.round(metres / 10) * 10)} m`;
}
