import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { DemoSession, getOngoingDemoSession } from '../services/RoamingSessionService';

type State = { owner: string | null; session: DemoSession | null; loading: boolean; error: string };
export function useOngoingDemoSession(accountKey: string | null, focused: boolean, refreshKey: number) {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [state, setState] = useState<State>({ owner: null, session: null, loading: false, error: '' });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!accountKey) {
      setState({ owner: null, session: null, loading: false, error: '' });
      return;
    }
    if (!focused || !foreground) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setState(previous => ({ owner: accountKey, session: previous.owner === accountKey ? previous.session : null, loading: true, error: '' }));
    const poll = async () => {
      try {
        const session = await getOngoingDemoSession();
        if (alive) setState({ owner: accountKey, session, loading: false, error: '' });
      } catch {
        // Preserve the last reading on outages; never turn a failed request into "no session".
        if (alive) setState(previous => ({ ...previous, loading: false,
          error: 'Could not refresh charging. Last received details may be out of date.' }));
      } finally {
        if (alive) timer = setTimeout(poll, 5000);
      }
    };
    void poll();
    // Ignore responses after navigation, refresh or account changes. Polls do not overlap.
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [accountKey, focused, foreground, refreshKey]);
  // Do not expose another account's saved card before the effect has reset state.
  return state.owner === accountKey ? state : { owner: accountKey, session: null, loading: !!accountKey, error: '' };
}
