// Route parameters are untrusted strings. Preserve zero; ignore missing/invalid values.
export function batteryPercent(value: unknown): number | undefined {
  if (Array.isArray(value)) value = value.length === 1 ? value[0] : undefined;
  if (typeof value === 'string') {
    if (!/^\d+(?:\.\d+)?$/.test(value.trim())) return undefined;
    value = Number(value.trim());
  }
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : undefined;
}

export function chargingVehicleId(value: unknown): number | undefined {
  if (Array.isArray(value)) value = value.length === 1 ? value[0] : undefined;
  if (typeof value === 'string') value = /^\d+$/.test(value) ? Number(value) : undefined;
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

export function chargingRangeError(current: unknown, target: unknown): string | null {
  const from = batteryPercent(current), to = batteryPercent(target);
  if (from === undefined) return 'Enter your current battery level from 0 to 99%.';
  if (from >= 100) return 'Your battery is already full. No charging is needed.';
  if (to === undefined || to <= 0) return 'Enter your target battery level from 1 to 100%.';
  if (to <= from) return 'Target battery level must be higher than the current level.';
  return null;
}
