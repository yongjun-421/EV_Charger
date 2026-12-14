import apiClient from '../api/client';
import { chargingFixError, type ChargingFix } from '../models/ChargingProximity';

export type SimulatedBattery = {
  source: 'simulated'; percent: number; remaining_percent: number; starting_percent: number;
  capacity_kwh: number; capacity_assumed: boolean;
  target_percent?: number;
};
export type DemoSession = {
  id: string; location_id: string; station: string; provider: string; connector: string;
  power_kw: number | null; status: 'pending_start' | 'active' | 'pending_stop' | 'completed' | 'failed';
  is_simulated: true; kwh: number | null; started_at: string | null; ended_at: string | null;
  updated_at: string | null; warning: string | null; created_at: string;
  vehicle_id?: number | null; vehicle?: string | null; license_plate?: string | null;
  battery?: SimulatedBattery | null;
  cost_estimate?: { currency: 'MYR'; total: number } | null;
};
export function parseDemoSession(value: unknown): DemoSession {
  const s = value as DemoSession;
  const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
  const date = (v: unknown) => text(v) && Number.isFinite(Date.parse(v as string));
  const number = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0);
  const b = s?.battery;
  const cost = s?.cost_estimate;
  const percent = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  if (!s || ![s.id, s.location_id, s.station, s.provider, s.connector].every(text)
    || !['pending_start', 'active', 'pending_stop', 'completed', 'failed'].includes(s.status)
    || s.is_simulated !== true || !number(s.kwh) || !number(s.power_kw)
    || !date(s.created_at) || ![s.started_at, s.ended_at, s.updated_at].every(v => v === null || date(v))
    || !(s.warning === null || text(s.warning))
    || !(s.vehicle_id == null || (Number.isSafeInteger(s.vehicle_id) && s.vehicle_id > 0))
    || ![s.vehicle, s.license_plate].every(v => v == null || text(v))
    || !(b == null || (b.source === 'simulated' && [b.percent, b.remaining_percent, b.starting_percent].every(percent)
      && Math.abs(b.percent + b.remaining_percent - 100) < 0.001
      && typeof b.capacity_kwh === 'number' && Number.isFinite(b.capacity_kwh) && b.capacity_kwh > 0
      && typeof b.capacity_assumed === 'boolean'))
    || !(b?.target_percent === undefined || (percent(b.target_percent) && b.target_percent >= b.starting_percent))
    || !(cost == null || (cost.currency === 'MYR' && typeof cost.total === 'number' && Number.isFinite(cost.total)
      && cost.total >= 0 && Math.abs(cost.total * 100 - Math.round(cost.total * 100)) < 0.00001))) throw new Error('Invalid demo session response');
  return s;
}
export async function listDemoSessions(): Promise<DemoSession[]> {
  const response = await apiClient.get('/roaming/sessions');
  if (!Array.isArray(response.data.data)) throw new Error('Invalid demo session list');
  return response.data.data.map(parseDemoSession);
}
export async function getDemoSession(id: string): Promise<DemoSession> {
  const response = await apiClient.get(`/roaming/sessions/${encodeURIComponent(id)}`, { timeout: 25000 });
  return parseDemoSession(response.data.data);
}
export async function getOngoingDemoSession(): Promise<DemoSession | null> {
  const sessions = await listDemoSessions();
  const open = sessions.find(s => ['pending_start', 'active', 'pending_stop'].includes(s.status));
  if (!open) return null;
  // The list is saved data; reconcile with the provider before showing current progress.
  const current = await getDemoSession(open.id);
  return current.status === 'failed' ? null : current;
}
export async function startDemoSession(locationId: string, connectorId: string, vehicleId: number, driverLocation: ChargingFix, initialSoc?: number, targetSoc = 100, cardUid?: string, queueTicketId?: number): Promise<DemoSession> {
  if (!Number.isSafeInteger(vehicleId) || vehicleId <= 0) throw new Error('Please select a vehicle before starting charging.');
  const error = chargingFixError(driverLocation);
  if (error) throw Error(error);
  if (initialSoc !== undefined && (!Number.isFinite(initialSoc) || initialSoc < 0 || initialSoc >= 100)) {
    throw Error('Set a current battery level below 100% before starting charging.');
  }
  if (!Number.isFinite(targetSoc) || targetSoc > 100 || targetSoc <= (initialSoc ?? 50)) throw Error('The target battery level must be above the current level and no more than 100%.');
  const response = await apiClient.post(cardUid === undefined ? '/roaming/sessions' : '/roaming/rfid/sessions', {
    ...(cardUid === undefined ? {} : { card_uid: cardUid }), location_id: locationId, connector_id: connectorId, vehicle_id: vehicleId, driver_location: driverLocation,
    ...(initialSoc !== undefined ? { initial_soc: initialSoc } : {}),
    target_soc: targetSoc,
    ...(queueTicketId === undefined ? {} : { queue_ticket_id: queueTicketId }),
  }, { timeout: 25000 });
  return parseDemoSession(response.data.data);
}
export async function stopDemoSession(id: string): Promise<DemoSession> {
  const response = await apiClient.post(`/roaming/sessions/${encodeURIComponent(id)}/stop`, {}, { timeout: 25000 });
  return parseDemoSession(response.data.data);
}
export type DemoBillLine = {
  type: 'ENERGY' | 'TIME' | 'FLAT'; start: string; end: string; quantity: number; billed_quantity: number;
  unit: 'kWh' | 'hour' | 'session'; unit_price: number; vat_percent: number; subtotal: number; tax: number; total: number;
};
export type BillPayment = { status: 'paid' | 'unpaid'; method: 'wallet' | 'legacy_demo' | null; reference: string | null; paid_at: string | null };
export type DemoBill = { record_id: string; is_simulated: true; received_at: string; currency: 'MYR'; lines: DemoBillLine[]; subtotal: number; tax: number; total: number; demo_paid_at?: string | null; payment?: BillPayment };
export const isBillPaid = (bill: DemoBill) => bill.payment?.status === 'paid' || !!bill.demo_paid_at;
export type DemoBillResult = { status: 'ready'; message: null; data: DemoBill } | { status: 'pending' | 'unavailable'; message: string; data: null };
export function parseDemoBill(value: unknown): DemoBillResult {
  const r = value as DemoBillResult;
  const fail = () => { throw new Error('Invalid demo bill response'); };
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const date = (s: unknown) => typeof s === 'string' && Number.isFinite(Date.parse(s));
  const cents = (n: number) => num(n) && Math.abs(n * 100 - Math.round(n * 100)) < 0.00001;
  if (!r || !['ready', 'pending', 'unavailable'].includes(r.status)) return fail();
  if (r.status !== 'ready') {
    if (r.data !== null || typeof r.message !== 'string' || !r.message.trim()) return fail();
    return r;
  }
  const b = r.data;
  if (!b || r.message !== null || typeof b.record_id !== 'string' || !b.record_id || b.is_simulated !== true || b.currency !== 'MYR'
    || !date(b.received_at) || !(b.demo_paid_at == null || date(b.demo_paid_at))
    || !Array.isArray(b.lines) || ![b.subtotal, b.tax, b.total].every(cents)) return fail();
  const p = b.payment;
  if (p !== undefined && (!p || !['paid', 'unpaid'].includes(p.status)
    || !['wallet', 'legacy_demo', null].includes(p.method)
    || !(p.reference === null || (typeof p.reference === 'string' && p.reference.length > 0))
    || !(p.paid_at === null || date(p.paid_at))
    || (p.status === 'paid' && (!p.paid_at || !p.method || (p.method === 'wallet' && !p.reference)))
    || (p.status === 'unpaid' && (p.paid_at !== null || p.reference !== null || p.method !== null || !!b.demo_paid_at)))) return fail();
  for (const l of b.lines) {
    if (!l || !['ENERGY', 'TIME', 'FLAT'].includes(l.type) || l.unit !== ({ ENERGY: 'kWh', TIME: 'hour', FLAT: 'session' } as const)[l.type]
      || !date(l.start) || !date(l.end) || Date.parse(l.end) <= Date.parse(l.start)
      || ![l.quantity, l.billed_quantity, l.unit_price, l.vat_percent].every(num) || l.vat_percent > 100 || l.billed_quantity < l.quantity
      || ![l.subtotal, l.tax, l.total].every(cents) || Math.round(l.subtotal * 100) + Math.round(l.tax * 100) !== Math.round(l.total * 100)) return fail();
  }
  for (const key of ['subtotal', 'tax', 'total'] as const) {
    if (b.lines.reduce((n, l) => n + Math.round(l[key] * 100), 0) !== Math.round(b[key] * 100)) return fail();
  }
  return r;
}
export async function getDemoBill(id: string): Promise<DemoBillResult> {
  const response = await apiClient.get(`/roaming/sessions/${encodeURIComponent(id)}/bill`, { timeout: 25000 });
  return parseDemoBill(response.data);
}
export async function payDemoBill(id: string, recordId: string): Promise<DemoBillResult> {
  const response = await apiClient.post(`/roaming/sessions/${encodeURIComponent(id)}/bill/payment`, { record_id: recordId, payment_method: 'wallet' });
  const result = parseDemoBill(response.data);
  if (result.status !== 'ready' || result.data.record_id !== recordId || !result.data.payment || !isBillPaid(result.data)) {
    throw new Error('Could not verify the wallet payment. Refresh the bill before trying again.');
  }
  return result;
}
export function sessionError(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: { message?: string } } })?.response;
  if (response?.status === 401) return 'Your session has expired. Please sign in again.';
  if (response?.status === 404) return 'This charging session is not available.';
  if (response?.status === 429) return 'Please wait a minute before sending another command.';
  if ([409, 422, 503].includes(response?.status ?? 0) && typeof response?.data?.message === 'string') return response.data.message;
  return 'Could not confirm the request. Open the charging session to check its status before trying again.';
}
