import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { ChargingDashboard, getChargingDashboard } from '../services/ChargingRecordsService';
import { getDemoBill } from '../services/RoamingSessionService';

export type ChargingDashboardState = { owner: string | null; data: ChargingDashboard | null; loading: boolean; error: string; billNotice: string };
export function useChargingDashboard(accountKey: string | null, focused: boolean, refreshKey: number) {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [state, setState] = useState<ChargingDashboardState>({ owner: null, data: null, loading: false, error: '', billNotice: '' });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!accountKey) { setState({ owner: null, data: null, loading: false, error: '', billNotice: '' }); return; }
    if (!focused || !foreground) return;
    let alive = true; let timer: ReturnType<typeof setTimeout> | undefined;
    const attempts = new Map<string, number>();
    setState(previous => ({ owner: accountKey, data: previous.owner === accountKey ? previous.data : null, loading: true, error: '', billNotice: '' }));
    const poll = async () => {
      try {
        const data = await getChargingDashboard();
        if (!alive) return;
        setState(previous => ({ ...previous, owner: accountKey, data, loading: false, error: '', billNotice: data.pending_bills ? previous.billNotice : '' }));
        // A stop can complete after the user leaves the session screen. Retrieve that bill here too.
        // Continue with other records if one provider bill stays unavailable.
        const id = data.pending_bill_session_ids.find(id => (attempts.get(id) ?? 0) < 6);
        if (id && (attempts.get(id) ?? 0) < 6) {
          attempts.set(id, (attempts.get(id) ?? 0) + 1);
          try {
            const bill = await getDemoBill(id);
            if (!alive) return;
            if (bill.status === 'ready') {
              const updated = await getChargingDashboard();
              if (alive) setState({ owner: accountKey, data: updated, loading: false, error: '',
                billNotice: updated.pending_bills ? 'Some final bills are still pending. Open Session History for details.' : '' });
            } else {
              if (bill.status === 'unavailable') attempts.set(id, 6);
              setState(previous => ({ ...previous, billNotice: bill.message }));
            }
          } catch {
            attempts.set(id, 6);
            if (alive) setState(previous => ({ ...previous, billNotice: 'Some final bills could not be loaded. Pull down to retry or open Session History.' }));
          }
        }
      } catch {
        if (alive) setState(previous => ({ ...previous, loading: false, error: 'Could not refresh charging totals. Saved figures may be out of date.' }));
      } finally { if (alive) timer = setTimeout(poll, 5000); }
    };
    void poll();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [accountKey, focused, foreground, refreshKey]);
  return state.owner === accountKey ? state : { owner: accountKey, data: null, loading: !!accountKey, error: '', billNotice: '' };
}
