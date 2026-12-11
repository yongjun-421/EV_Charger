import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStripe } from '@stripe/stripe-react-native';
import { createTopUp, checkTopUp, pendingTopUp, requireStripeTestKey, walletPaymentError, WalletTopUp } from '../services/WalletPaymentService';

type SavedRequest = { id: string; amount: number };
// Only a request deduplication identifier, never an authentication token.
const requestId = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const n = Math.floor(Math.random() * 16); return (c === 'x' ? n : (n & 3) | 8).toString(16);
});
export function useWalletTopUp(memberId: number) {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [pending, setPending] = useState<SavedRequest | null>(null);
  const [receipt, setReceipt] = useState<WalletTopUp | null>(null);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const epoch = useRef(0), active = useRef(false), working = useRef(false);
  const key = `wallet_top_up_${memberId}`;
  const accept = async (row: WalletTopUp, version: number) => {
    if (!active.current || epoch.current !== version) return;
    if (row.status === 'pending') {
      await AsyncStorage.setItem(key, JSON.stringify({ id: row.id, amount: row.amount }));
      if (active.current && epoch.current === version) {
        setPending({ id: row.id, amount: row.amount });
        setNotice('This top-up is not yet confirmed. Continue payment, or press Back to cancel it.');
      }
    } else {
      await AsyncStorage.removeItem(key);
      if (active.current && epoch.current === version) {
        setPending(null); setReceipt(row.status === 'succeeded' ? row : null);
        setNotice(row.status === 'succeeded' ? 'Top-up verified. Your wallet has been credited.' : 'Top-up cancelled. No wallet credit was added.');
      }
    }
  };
  useFocusEffect(useCallback(() => {
    active.current = true; const version = ++epoch.current;
    setLoading(true); setReady(false); setError(''); setBusy(working.current);
    const load = async () => {
      try {
        const row = await pendingTopUp();
        if (!active.current || version !== epoch.current) return;
        setReady(true);
        if (row) { setPending({ id: row.id, amount: row.amount }); await accept(await checkTopUp(row.id), version); }
        else {
          const raw = await AsyncStorage.getItem(key);
          const saved = raw ? JSON.parse(raw) : null;
          if (saved && (typeof saved.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(saved.id)
            || typeof saved.amount !== 'number' || saved.amount < 10 || saved.amount > 1000)) throw Error('The saved top-up needs review.');
          if (active.current && version === epoch.current) {
            setPending(saved);
            if (saved) await accept(await checkTopUp(saved.id), version);
          }
        }
      } catch (e) { if (active.current && version === epoch.current) setError(walletPaymentError(e)); }
      finally { if (active.current && version === epoch.current) setLoading(false); }
    };
    void load();
    return () => { active.current = false; ++epoch.current; };
  }, [key, revision]));
  const run = async (kind: 'pay' | 'check' | 'cancel', amount: number): Promise<boolean> => {
    if (!active.current || working.current || loading) return false;
    if (!ready) {
      if (kind === 'cancel') setError('Could not check unfinished payments. Retry loading wallet payments before leaving.');
      return false;
    }
    const version = epoch.current;
    working.current = true; setBusy(true); setError(''); setNotice(''); setReceipt(null);
    const current = () => active.current && epoch.current === version;
    try {
      if (kind !== 'pay' && !pending) return kind === 'cancel';
      if (kind === 'pay') {
        requireStripeTestKey();
        const request = pending ?? { id: requestId(), amount };
        if (!Number.isFinite(request.amount) || request.amount < 10 || request.amount > 1000
          || Math.abs(request.amount * 100 - Math.round(request.amount * 100)) > 0.00001) throw Error('Enter an amount from RM10 to RM1,000 with up to two decimal places.');
        await AsyncStorage.setItem(key, JSON.stringify(request));
        if (!current()) return false;
        setPending(request);
        const row = await createTopUp(request.id, request.amount);
        if (!current()) return false;
        if (row.status !== 'pending') { await accept(row, version); return current(); }
        if (!row.client_secret) throw Error('Payment details are unavailable. Recheck this top-up.');
        const init = await initPaymentSheet({ paymentIntentClientSecret: row.client_secret,
          ...(row.customer_id && row.customer_session_client_secret ? {
            customerId: row.customer_id, customerSessionClientSecret: row.customer_session_client_secret,
          } : {}),
          merchantDisplayName: 'EV Charger', returnURL: 'EVCharger://stripe-redirect', allowsDelayedPaymentMethods: false });
        if (!current()) return false;
        if (init.error) throw Error(init.error.message);
        const presented = await presentPaymentSheet();
        if (!current()) return false;
        // Native success/cancellation is not authoritative: verify on the server.
        await accept(await checkTopUp(row.id), version);
        if (presented.error && presented.error.code !== 'Canceled' && current()) setError(presented.error.message);
      } else {
        const row = await checkTopUp(pending!.id, kind === 'cancel');
        await accept(row, version);
        if (kind === 'cancel' && row.status === 'pending' && current()) {
          setError('Payment is still processing. Please wait, then press Back again.');
        }
        return current() && row.status !== 'pending';
      }
      return false;
    } catch (e) {
      if (kind === 'cancel' && (e as { response?: { status?: number } })?.response?.status === 404 && current()) {
        try { await AsyncStorage.removeItem(key); }
        catch { if (current()) setError('Could not clear the unfinished request. Please try Back again.'); return false; }
        if (current()) { setPending(null); setNotice('The unfinished request was cleared. No top-up exists for it.'); return true; }
      } else if (current()) setError(walletPaymentError(e));
      return false;
    }
    finally { working.current = false; if (active.current) setBusy(false); }
  };
  return { pending, receipt, loading, ready, busy, error, notice, reload: () => setRevision(n => n + 1), pay: (amount: number) => run('pay', amount),
    recheck: () => run('check', 0), cancel: () => run('cancel', 0), cancelBeforeLeaving: () => run('cancel', 0) };
}
