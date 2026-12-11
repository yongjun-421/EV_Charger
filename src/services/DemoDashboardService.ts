import apiClient from '../api/client';

export type DemoDashboard = {
  is_simulated: true; currency: 'MYR'; completed_sessions: number; billed_sessions: number;
  pending_bills: number; unavailable_bills: number; pending_bill_session_id: string | null; pending_bill_session_ids: string[];
  total_charging_seconds: number; total_energy_kwh: number; total_cost: number | null;
  estimated_co2_kg: number; co2_factor_kg_per_kwh: number;
};
export function parseDemoDashboard(value: unknown): DemoDashboard {
  const d = value as DemoDashboard;
  const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const integer = (v: unknown) => number(v) && Number.isSafeInteger(v);
  if (!d || d.is_simulated !== true || d.currency !== 'MYR'
    || ![d.completed_sessions, d.billed_sessions, d.pending_bills, d.unavailable_bills, d.total_charging_seconds].every(integer)
    || ![d.total_energy_kwh, d.estimated_co2_kg, d.co2_factor_kg_per_kwh].every(number)
    || d.completed_sessions !== d.billed_sessions + d.pending_bills + d.unavailable_bills
    || (d.pending_bills > 0 ? typeof d.pending_bill_session_id !== 'string' || !d.pending_bill_session_id : d.pending_bill_session_id !== null)
    || !Array.isArray(d.pending_bill_session_ids) || d.pending_bill_session_ids.length !== d.pending_bills
    || !d.pending_bill_session_ids.every(id => typeof id === 'string' && id.trim().length > 0)
    || new Set(d.pending_bill_session_ids).size !== d.pending_bill_session_ids.length
    || (d.pending_bill_session_ids[0] ?? null) !== d.pending_bill_session_id
    || (d.completed_sessions > 0 && d.billed_sessions === 0 ? d.total_cost !== null : !number(d.total_cost))
    || (d.total_cost !== null && Math.abs(d.total_cost * 100 - Math.round(d.total_cost * 100)) > 0.00001)) {
    throw new Error('Invalid demo dashboard response');
  }
  return d;
}
export async function getDemoDashboard(): Promise<DemoDashboard> {
  const response = await apiClient.get('/roaming/dashboard');
  return parseDemoDashboard(response.data.data);
}
export function formatDemoDuration(seconds: number): string {
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m ${Math.floor(seconds % 60)}s`;
}
