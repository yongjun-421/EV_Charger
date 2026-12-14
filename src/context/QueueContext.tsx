import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { router, usePathname } from 'expo-router';
import apiClient from '../api/client';
import type { RoamingStation } from '../services/RoamingService';
import { useAuth } from './AuthContext';

type Ticket = {
  id: number; station: RoamingStation; connector_id: string; label: string;
  position: number; count: number; expires_at: string | null; server_time: string;
};
type Queue = {
  ticket: Ticket | null; busy: boolean; error: string; deadline: number | null;
  join: (location: string, connector: string) => void; leave: () => void; open: () => void;
};
const Context = createContext<Queue | null>(null);
export const useQueue = () => useContext(Context)!;

export function QueueProvider({ children }: React.PropsWithChildren) {
  const { token, user } = useAuth();
  const owner = user && token ? token : null;
  const [state, setState] = useState<{ owner: string | null; ticket: Ticket | null; deadline: number | null }>({
    owner: null, ticket: null, deadline: null,
  });
  const ticket = state.owner === owner ? state.ticket : null;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const changing = useRef(false);
  const version = useRef(0);
  const pathname = usePathname();
  const shown = useRef('');
  const notified = useRef<number | null>(null);
  const acknowledged = useRef<number | null>(null);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');

  function accept(next: Ticket | null) {
    const remaining = next?.expires_at ? Date.parse(next.expires_at) - Date.parse(next.server_time) : null;
    setState({ owner, ticket: next, deadline: remaining === null ? null : Date.now() + remaining });
    setError('');
  }

  function showMissed(missed?: { ticket_id: number; station: string; bay: string; passed_on: boolean }) {
    if (!missed || AppState.currentState !== 'active') return;
    const id = missed.ticket_id;
    const acknowledge = () => {
      acknowledged.current = id;
      void apiClient.delete('/roaming/queue/missed/' + id).catch(() => {
        // Retry on the next poll if the server still has this alert.
      });
    };
    if (acknowledged.current === id) return acknowledge();
    if (notified.current === id) return;
    notified.current = id;
    Alert.alert('You missed your charging turn',
      missed.station + ' · ' + missed.bay + '\nYour two minutes ended before charging started. ' +
        (missed.passed_on ? 'The turn passed to the next driver.' : 'The bay has been released.'),
      [{ text: 'OK', onPress: acknowledge }], { cancelable: false });
  }

  useEffect(() => {
    const subscription = AppState.addEventListener('change', value => setForeground(value === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    version.current++;
    changing.current = false;
    shown.current = '';
    notified.current = null;
    acknowledged.current = null;
    setError('');
    setBusy(false);
    setState({ owner, ticket: null, deadline: null });
    return () => { version.current++; };
  }, [owner]);

  useEffect(() => {
    if (!owner || !foreground) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const request = version.current;
      try {
        if (changing.current) return;
        const response = await apiClient.get('/roaming/queue');
        if (alive && request === version.current) {
          accept(response.data.data);
          showMissed(response.data.missed);
        }
      } catch {
        if (alive && request === version.current) setError('Queue updates interrupted. Reconnecting…');
      } finally {
        if (alive) timer = setTimeout(poll, ticket ? 2000 : 15000);
      }
    }
    void poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [owner, foreground, ticket?.id]);

  async function change(join?: { location_id: string; connector_id: string }) {
    if (!owner || changing.current || (!join && !ticket)) return;
    changing.current = true;
    setBusy(true);
    const request = ++version.current;
    try {
      const response = join ? await apiClient.post('/roaming/queue', join) : await apiClient.delete('/roaming/queue/' + ticket!.id);
      if (request !== version.current) return;
      accept(response.data.data);
      if (join && response.data.data?.position !== 1) router.replace('/(tabs)');
    } catch (e) {
      if (request !== version.current) return;
      const response = (e as { response?: { status: number; data?: { message?: string } } }).response;
      Alert.alert('Charging queue', response && [409, 422].includes(response.status) && response.data?.message
        ? response.data.message : 'Could not confirm the change. Check your queue on Home.');
    } finally {
      if (request === version.current) { changing.current = false; setBusy(false); }
    }
  }
  function open() {
    if (!ticket || ticket.position !== 1 || (state.deadline && Date.now() >= state.deadline)) return;
    if (pathname !== '/queueTurn') router.push('/queueTurn');
  }

  useEffect(() => {
    if (!owner || !foreground || ticket?.position !== 1 || busy || pathname === '/login') return;
    const phase = ticket.id + (ticket.expires_at ? ':ready' : ':waiting');
    if (phase === shown.current) return;
    shown.current = phase;
    open();
  }, [owner, foreground, ticket?.id, ticket?.position, ticket?.expires_at, pathname, busy]);

  return <Context.Provider value={{ ticket, busy, error, deadline: ticket ? state.deadline : null, open,
    join: (location_id, connector_id) => void change({ location_id, connector_id }), leave: () => void change() }}>
    {children}
  </Context.Provider>;
}
