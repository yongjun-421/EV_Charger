import apiClient from '../api/client';
import { DemoSession, parseDemoSession } from './RoamingSessionService';

type HistoryBill = { status: 'ready'; currency: 'MYR'; total: number; record_id: string }
  | { status: 'pending' | 'unavailable'; currency: null; total: null; record_id: null };
export type DemoHistoryItem = DemoSession & { duration_seconds: number; bill: HistoryBill };
export type DemoHistoryPage = { data: DemoHistoryItem[]; next_cursor: string | null };
export function parseDemoHistory(value: unknown): DemoHistoryPage {
  const r = value as DemoHistoryPage;
  const fail = (): never => { throw new Error('Invalid demo history response'); };
  if (!r || !Array.isArray(r.data) || r.data.length > 20 || !(r.next_cursor === null ||
    (typeof r.next_cursor === 'string' && /^[A-Za-z0-9_-]{1,2048}$/.test(r.next_cursor)))) return fail();
  for (const row of r.data) {
    const s = parseDemoSession(row), b = row.bill;
    if (s.status !== 'completed' || s.kwh === null || !s.started_at || !s.ended_at
      || Date.parse(s.ended_at) < Date.parse(s.started_at) || !Number.isSafeInteger(row.duration_seconds) || row.duration_seconds < 0
      || row.duration_seconds !== Math.floor((Date.parse(s.ended_at) - Date.parse(s.started_at)) / 1000)
      || !b || !['ready', 'pending', 'unavailable'].includes(b.status)) return fail();
    if (b.status === 'ready') {
      if (b.currency !== 'MYR' || typeof b.total !== 'number' || !Number.isFinite(b.total) || b.total < 0
        || Math.abs(b.total * 100 - Math.round(b.total * 100)) > 0.00001 || typeof b.record_id !== 'string' || !b.record_id.trim()) return fail();
    } else if (b.total !== null || b.currency !== null || b.record_id !== null) return fail();
  }
  if (new Set(r.data.map(s => s.id)).size !== r.data.length || (!r.data.length && r.next_cursor !== null)) return fail();
  return r;
}
export async function getDemoHistory(cursor: string | null = null): Promise<DemoHistoryPage> {
  const response = await apiClient.get('/roaming/history', { params: cursor ? { cursor } : {} });
  const page = parseDemoHistory(response.data);
  if (cursor && page.next_cursor === cursor) throw new Error('History pagination did not advance');
  return page;
}
