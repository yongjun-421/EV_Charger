import apiClient from '../api/client';
import type { DemoBillLine } from './RoamingSessionService';

export type EstimateSource = 'local' | 'ocpi';
export type EstimateMode = 'energy' | 'duration';
export type EstimateConnector = { id: string; label: string; standard: string; power_kw: number | null; availability: string;
  can_estimate: boolean; unavailable_reason: string | null };
export type EstimateLocation = { source: EstimateSource; location_id: string; station: string; provider: string;
  time_zone: 'Asia/Kuala_Lumpur'; is_simulated: boolean; stale: boolean; connectors: EstimateConnector[] };
export type ChargingEstimate = Omit<EstimateLocation, 'connectors'> & { is_estimate: true; connector_id: string; connector: string;
  mode: EstimateMode; input_value: number; power_kw: number; estimated_energy_kwh: number; duration_minutes: number;
  starts_at: string; ends_at: string; tariff_id: string; assumptions: string;
  breakdown: { currency: 'MYR'; lines: DemoBillLine[]; subtotal: number; tax: number; total: number } };
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const date = (v: unknown): v is string => text(v) && Number.isFinite(Date.parse(v));
const money = (v: unknown): v is number => number(v) && Math.abs(v * 100 - Math.round(v * 100)) < 0.00001;
const fail = (): never => { throw Error('The charging estimate could not be verified. Please try again.'); };
function identity(value: EstimateLocation | ChargingEstimate): boolean {
  return !!value && ['local', 'ocpi'].includes(value.source) && [value.location_id, value.station, value.provider].every(text)
    && value.time_zone === 'Asia/Kuala_Lumpur' && typeof value.is_simulated === 'boolean' && typeof value.stale === 'boolean';
}
export function parseEstimateLocation(value: unknown): EstimateLocation {
  const location = value as EstimateLocation;
  if (!identity(location) || !Array.isArray(location.connectors)) return fail();
  for (const c of location.connectors) {
    if (!c || ![c.id, c.label, c.standard, c.availability].every(text) || !(c.power_kw === null || (number(c.power_kw) && c.power_kw > 0))
      || typeof c.can_estimate !== 'boolean' || !(c.unavailable_reason === null || text(c.unavailable_reason))
      || (c.can_estimate && (c.power_kw === null || c.unavailable_reason !== null))
      || (!c.can_estimate && !c.unavailable_reason)) return fail();
  }
  if (new Set(location.connectors.map(c => c.id)).size !== location.connectors.length) return fail();
  return location;
}
export function parseChargingEstimate(value: unknown): ChargingEstimate {
  const q = value as ChargingEstimate;
  if (!identity(q) || q.is_estimate !== true || q.stale || ![q.connector_id, q.connector, q.tariff_id, q.assumptions].every(text)
    || !['energy', 'duration'].includes(q.mode) || !number(q.input_value) || q.input_value <= 0
    || !number(q.power_kw) || q.power_kw <= 0 || !number(q.estimated_energy_kwh) || q.estimated_energy_kwh <= 0 || q.estimated_energy_kwh > 10000
    || !number(q.duration_minutes) || q.duration_minutes <= 0 || q.duration_minutes > 10080
    || !date(q.starts_at) || !date(q.ends_at) || Date.parse(q.ends_at) <= Date.parse(q.starts_at)
    || Math.abs(Date.parse(q.ends_at) - Date.parse(q.starts_at) - q.duration_minutes * 60000) > 1.01
    || Math.abs(q.estimated_energy_kwh - q.power_kw * q.duration_minutes / 60) > Math.max(0.000002, q.power_kw / 3600000)) return fail();
  const b = q.breakdown;
  if (!b || b.currency !== 'MYR' || !Array.isArray(b.lines) || !b.lines.length || ![b.subtotal, b.tax, b.total].every(money)) return fail();
  for (const l of b.lines) {
    if (!l || !['ENERGY', 'TIME', 'FLAT'].includes(l.type) || l.unit !== ({ ENERGY: 'kWh', TIME: 'hour', FLAT: 'session' } as const)[l.type]
      || !date(l.start) || !date(l.end) || Date.parse(l.start) < Date.parse(q.starts_at) || Date.parse(l.end) > Date.parse(q.ends_at)
      || Date.parse(l.end) <= Date.parse(l.start) || ![l.quantity, l.billed_quantity, l.unit_price, l.vat_percent].every(number)
      || l.billed_quantity < l.quantity || l.vat_percent > 100 || ![l.subtotal, l.tax, l.total].every(money)
      || Math.round(l.subtotal * 100) + Math.round(l.tax * 100) !== Math.round(l.total * 100)) return fail();
  }
  for (const field of ['subtotal', 'tax', 'total'] as const)
    if (b.lines.reduce((sum, line) => sum + Math.round(line[field] * 100), 0) !== Math.round(b[field] * 100)) return fail();
  if (Math.round(b.subtotal * 100) + Math.round(b.tax * 100) !== Math.round(b.total * 100)) return fail();
  return q;
}
export async function fetchEstimateOptions(source: EstimateSource, id: string, signal?: AbortSignal): Promise<EstimateLocation> {
  const response = await apiClient.get(`/charging/estimate-options/${source}/${encodeURIComponent(id)}`, { signal });
  const result = parseEstimateLocation(response.data.data);
  if (result.source !== source || result.location_id !== id) return fail();
  return result;
}
export function estimateInputError(mode: EstimateMode, value: string): string | null {
  const limit = mode === 'energy' ? 10000 : 10080;
  return /^\d+(\.\d{1,2})?$/.test(value.trim()) && Number(value) > 0 && Number(value) <= limit ? null
    : `Enter ${mode === 'energy' ? 'energy in kWh' : 'charging time in minutes'} greater than 0 and up to ${limit.toLocaleString()}, with at most two decimal places.`;
}
export async function calculateChargingEstimate(source: EstimateSource, id: string, connectorId: string, mode: EstimateMode, value: string, signal?: AbortSignal): Promise<ChargingEstimate> {
  const error = estimateInputError(mode, value); if (error) throw Error(error);
  const response = await apiClient.post('/charging/cost-estimate', { source, location_id: id, connector_id: connectorId, mode, value: value.trim() }, { signal });
  const result = parseChargingEstimate(response.data.data);
  if (result.source !== source || result.location_id !== id || result.connector_id !== connectorId || result.mode !== mode
    || result.input_value !== Number(value) || Math.abs((mode === 'energy' ? result.estimated_energy_kwh : result.duration_minutes) - Number(value)) > 0.00001) return fail();
  return result;
}
export function estimateError(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: { message?: string } } })?.response;
  if (response?.status === 401) return 'Please sign in again to estimate charging cost.';
  if (response?.status === 404) return 'This charger is no longer available. Choose another charger.';
  if (response?.status === 429) return 'Please wait a moment before calculating again.';
  if (response && [409, 422].includes(response.status ?? 0) && text(response.data?.message)) return response.data!.message!;
  return error instanceof Error && !response ? error.message : 'Could not calculate the estimate. Check your connection and refresh prices.';
}
