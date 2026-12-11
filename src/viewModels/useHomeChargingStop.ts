import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import apiClient from '../api/client';
import { DemoSession, stopDemoSession, sessionError } from '../services/RoamingSessionService';

type Source = 'local' | 'ocpi';
type LocalSession = { id: number | string } | null;
type State = { owner: string | null; stopping: Source | null; error: string };
export function useHomeChargingStop(owner: string | null, focused: boolean, demo: DemoSession | null, local: LocalSession,
  onStopped: (source: Source, id: string) => void) {
  const current = useRef({ owner, focused, demo, local, onStopped });
  current.current = { owner, focused, demo, local, onStopped };
  const alive = useRef(true);
  const scope = useRef(0);
  const busy = useRef<{ owner: string; source: Source; id: string } | null>(null);
  const [state, setState] = useState<State>({ owner, stopping: null, error: '' });
  useEffect(() => { alive.current = true; scope.current++; return () => { alive.current = false; scope.current++; }; }, [owner, focused]);
  const stop = async (source: Source, id: string) => {
    const context = current.current;
    if (!alive.current || !context.owner || !context.focused || AppState.currentState !== 'active'
      || (busy.current && busy.current.owner === context.owner)) return;
    if (source === 'ocpi' ? context.demo?.id !== id || context.demo.status !== 'active' : String(context.local?.id) !== id) return;
    const request = { owner: context.owner, source, id };
    busy.current = request;
    const requestScope = scope.current;
    setState({ owner: request.owner, stopping: source, error: '' });
    const canUpdate = () => alive.current && scope.current === requestScope && current.current.owner === request.owner && current.current.focused && AppState.currentState === 'active';
    try {
      if (source === 'ocpi') {
        const result = await stopDemoSession(id);
        if (!['pending_stop', 'completed'].includes(result.status)) throw Error('Stop not confirmed');
      } else {
        await apiClient.post(`/charging-sessions/stop/${encodeURIComponent(id)}`, { session_id: id });
      }
      if (canUpdate()) current.current.onStopped(source, id);
    } catch (error) {
      if (canUpdate()) setState({ owner: request.owner, stopping: null, error: source === 'ocpi' ? sessionError(error)
        : 'Could not confirm stopping. Refresh Home to check the session before trying again.' });
    } finally {
      if (busy.current === request) busy.current = null;
      if (canUpdate()) setState(previous => previous.owner === request.owner ? { ...previous, stopping: null } : previous);
    }
  };
  // Busy state comes from the request ref too, so returning after a blur cannot leave a stuck button.
  return { stop, stopping: busy.current?.owner === owner ? busy.current.source : null,
    error: state.owner === owner ? state.error : '' };
}
