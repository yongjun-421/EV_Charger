import apiClient from '../api/client';

export type ChargingRecord = {
  id: string; session_id: string; source: 'local' | 'ocpi'; is_simulated: boolean;
  station: string; provider: string; connector: string; vehicle: string | null; license_plate: string | null;
  started_at: string | null; ended_at: string | null; duration_seconds: number | null; kwh: number | null;
  can_pay?: boolean;
  payment_status?: 'paid' | 'unpaid' | null;
  bill: { status: 'ready'; currency: 'MYR'; total: number; record_id: string | null }
    | { status: 'pending' | 'unavailable'; currency: null; total: null; record_id: null };
};
export type ChargingHistoryPage = { data: ChargingRecord[]; next_cursor: string | null };
export type ChargingDashboard = {
  monthly_budget?: { month: string; limit_cents: number | null; spent_cents: number; missing: number };
  currency: 'MYR'; completed_sessions: number; billed_sessions: number; pending_payments: number; pending_bills: number; unavailable_bills: number;
  pending_bill_session_ids: string[]; total_charging_seconds: number; total_energy_kwh: number; total_cost: number | null;
  simulated_sessions: number; simulated_cost: number | null; incomplete_sessions: number;
  estimated_co2_kg: number; co2_factor_kg_per_kwh: number;
};
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const integer = (v: unknown) => number(v) && Number.isSafeInteger(v);
const money = (v: unknown) => number(v) && Math.abs(v * 100 - Math.round(v * 100)) < 0.00001;
const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
const date = (v: unknown) => text(v) && Number.isFinite(Date.parse(v));
const fail = (): never => { throw new Error('Invalid charging records response'); };
export function parseChargingRecord(value: unknown): ChargingRecord {
  const r = value as ChargingRecord;
  if (!r || !['local', 'ocpi'].includes(r.source) || !text(r.session_id) || r.id !== `${r.source}:${r.session_id}`
    || (r.source === 'local' ? !/^\d+$/.test(r.session_id) : !/^[a-f0-9-]{36}$/i.test(r.session_id))
    || typeof r.is_simulated !== 'boolean' || ![r.station, r.provider, r.connector].every(text)
    || (r.can_pay !== undefined && (typeof r.can_pay !== 'boolean' || r.source !== 'local'))
    || (r.payment_status != null && !['paid', 'unpaid'].includes(r.payment_status))
    || ![r.vehicle, r.license_plate].every(v => v === null || typeof v === 'string')
    || ![r.started_at, r.ended_at].every(v => v === null || date(v))
    || !(r.kwh === null || number(r.kwh)) || !(r.duration_seconds === null || integer(r.duration_seconds))) return fail();
  const duration = r.started_at && r.ended_at && Date.parse(r.ended_at) >= Date.parse(r.started_at)
    ? Math.floor((Date.parse(r.ended_at) - Date.parse(r.started_at)) / 1000) : null;
  if (r.duration_seconds !== duration) return fail();
  const b = r.bill;
  if (!b || !['ready', 'pending', 'unavailable'].includes(b.status)) return fail();
  if (b.status === 'ready') {
    if (b.currency !== 'MYR' || !money(b.total) || !(b.record_id === null || text(b.record_id))
      || (r.source === 'ocpi' && !text(b.record_id))) return fail();
  } else if (b.currency !== null || b.total !== null || b.record_id !== null) return fail();
  return r;
}
export function parseChargingHistory(value: unknown): ChargingHistoryPage {
  const p = value as ChargingHistoryPage;
  if (!p || !Array.isArray(p.data) || p.data.length > 20 || !(p.next_cursor === null ||
    (typeof p.next_cursor === 'string' && /^[A-Za-z0-9_-]{1,2048}$/.test(p.next_cursor)))) return fail();
  p.data.forEach(parseChargingRecord);
  if (new Set(p.data.map(r => r.id)).size !== p.data.length || (!p.data.length && p.next_cursor !== null)) return fail();
  return p;
}
export function parseChargingDashboard(value: unknown): ChargingDashboard {
  const d = value as ChargingDashboard;
  const budget = d?.monthly_budget;
  if (budget !== undefined && (!budget || !text(budget.month) || !integer(budget.spent_cents) || !integer(budget.missing)
    || (budget.limit_cents !== null && (!integer(budget.limit_cents) || budget.limit_cents < 1)))) return fail();
  if (!d || d.currency !== 'MYR'
    || ![d.completed_sessions, d.billed_sessions, d.pending_payments, d.pending_bills, d.unavailable_bills, d.total_charging_seconds, d.simulated_sessions, d.incomplete_sessions].every(integer)
    || ![d.total_energy_kwh, d.estimated_co2_kg, d.co2_factor_kg_per_kwh].every(number)
    || d.completed_sessions !== d.billed_sessions + d.pending_bills + d.unavailable_bills
    || d.pending_payments > d.billed_sessions
    || d.simulated_sessions > d.completed_sessions || d.incomplete_sessions > d.completed_sessions
    || !Array.isArray(d.pending_bill_session_ids) || d.pending_bill_session_ids.length !== d.pending_bills
    || !d.pending_bill_session_ids.every(text) || new Set(d.pending_bill_session_ids).size !== d.pending_bills
    || (d.completed_sessions && !d.billed_sessions ? d.total_cost !== null : !money(d.total_cost))
    || !(d.simulated_cost === null || money(d.simulated_cost))
    || (d.simulated_sessions === 0 && d.simulated_cost !== 0)
    || (d.simulated_cost !== null && d.total_cost !== null && d.simulated_cost > d.total_cost)) return fail();
  return d;
}
export async function getChargingHistory(cursor: string | null = null): Promise<ChargingHistoryPage> {
  const response = await apiClient.get('/charging/history', { params: cursor ? { cursor } : {} });
  const page = parseChargingHistory(response.data);
  if (cursor && page.next_cursor === cursor) throw new Error('History pagination did not advance');
  return page;
}
export async function getChargingRecord(source: string, id: string): Promise<ChargingRecord> {
  if (!['local', 'ocpi'].includes(source)) return fail();
  const response = await apiClient.get(`/charging/history/${source}/${encodeURIComponent(id)}`);
  const record = parseChargingRecord(response.data.data);
  if (record.source !== source || record.session_id !== id) return fail();
  return record;
}
export async function getChargingDashboard(): Promise<ChargingDashboard> {
  const response = await apiClient.get('/charging/dashboard');
  return parseChargingDashboard(response.data.data);
}
export const formatChargingDuration = (seconds: number) => `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m ${Math.floor(seconds % 60)}s`;
