import apiClient from '../api/client';

export type WalletBalance = { balance: number; currency: 'MYR'; status: string };
export type WalletTopUp = { id: string; amount: number; currency: 'MYR'; status: 'pending' | 'succeeded' | 'cancelled';
  client_secret: string | null; reference: string | null; verified_at: string | null;
  customer_id?: string; customer_session_client_secret?: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const stripeTestKey = (process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '').trim();
export function requireStripeTestKey(): void {
  if (!/^pk_test_[A-Za-z0-9]+$/.test(stripeTestKey)) throw Error('Stripe test payments are not configured yet. Your wallet has not been charged.');
}
export async function getWalletBalance(): Promise<WalletBalance> {
  const { data } = await apiClient.get('/wallet');
  const wallet = data.data;
  if (!wallet || wallet.currency !== 'MYR' || !/^\d+(\.\d{1,2})?$/.test(String(wallet.balance))
    || !Number.isFinite(Number(wallet.balance)) || typeof wallet.status !== 'string') throw Error('Could not verify your wallet balance.');
  return { balance: Number(wallet.balance), currency: 'MYR', status: wallet.status.trim().toLowerCase() };
}
export function parseTopUp(value: unknown): WalletTopUp {
  const row = value as WalletTopUp;
  if (!row || !uuid.test(row.id) || typeof row.amount !== 'number' || !Number.isFinite(row.amount)
    || row.amount < 10 || row.amount > 1000 || Math.abs(row.amount * 100 - Math.round(row.amount * 100)) > 0.00001
    || row.currency !== 'MYR' || !['pending', 'succeeded', 'cancelled'].includes(row.status)
    || !(row.client_secret === null || (typeof row.client_secret === 'string' && /^pi_.*_secret_/.test(row.client_secret)))
    || !(row.reference === null || (typeof row.reference === 'string' && row.reference.startsWith('pi_')))
    || !(row.verified_at === null || (typeof row.verified_at === 'string' && Number.isFinite(Date.parse(row.verified_at))))
    || (row.status === 'succeeded' && (!row.reference || !row.verified_at))
    || ((row.customer_id !== undefined || row.customer_session_client_secret !== undefined)
      && (row.status !== 'pending' || typeof row.customer_id !== 'string' || !row.customer_id.startsWith('cus_')
        || typeof row.customer_session_client_secret !== 'string' || !row.customer_session_client_secret.startsWith('cuss_'))))
    throw Error('The top-up result could not be verified. Recheck before trying another payment.');
  return row;
}
export async function pendingTopUp(): Promise<WalletTopUp | null> {
  const response = await apiClient.get('/wallet/top-ups/pending');
  return response.data.data === null ? null : parseTopUp(response.data.data);
}
export async function createTopUp(id: string, amount: number): Promise<WalletTopUp> {
  const response = await apiClient.post('/wallet/top-ups', { request_id: id, amount }, { timeout: 25000 });
  const result = parseTopUp(response.data.data);
  if (result.id !== id || result.amount !== amount) throw Error('This top-up does not match the requested amount.');
  return result;
}
export async function checkTopUp(id: string, cancel = false): Promise<WalletTopUp> {
  const response = await apiClient.post(`/wallet/top-ups/${encodeURIComponent(id)}/${cancel ? 'cancel' : 'check'}`, {}, { timeout: 25000 });
  const result = parseTopUp(response.data.data);
  if (result.id !== id) throw Error('This top-up does not match your request.');
  return result;
}
export function walletPaymentError(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: { message?: string } } })?.response;
  if (response?.status === 401) return 'Please sign in again to access your wallet.';
  if (response?.status === 429) return 'Please wait a minute before checking again.';
  if (response && [409, 422, 503].includes(response.status ?? 0) && typeof response.data?.message === 'string') return response.data.message;
  return error instanceof Error && !response ? error.message : 'Could not verify the payment. Recheck your existing top-up before starting another.';
}
