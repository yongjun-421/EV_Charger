import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getReservationAvailability } from '../services/ReservationAvailabilityService';
export function useReservationAvailability(owner: string | null, locationId: string, focused: boolean, source: 'ocpi' | 'local' = 'ocpi') {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([owner, source, locationId]);
  const [state, setState] = useState({ key: '', reserved: [] as string[], loading: true, error: '' });
  useEffect(() => {
    const listener = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!owner || !locationId || !focused || !foreground) return;
    let alive = true; let timer: ReturnType<typeof setTimeout> | undefined;
    setState(previous => ({ key, reserved: previous.key === key ? previous.reserved : [], loading: true, error: '' }));
    const poll = async () => {
      try {
        const reserved = await getReservationAvailability(locationId, source);
        if (alive) setState({ key, reserved, loading: false, error: '' });
      } catch {
        if (alive) setState(previous => ({ ...previous, loading: false, error: 'Could not check reservations. Availability is updating automatically.' }));
      } finally { if (alive) timer = setTimeout(poll, 5000); }
    };
    void poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [key, focused, foreground, revision]);
  const current = state.key === key ? state : { key, reserved: [], loading: !!owner && !!locationId, error: '' };
  return { ...current, refresh: () => setRevision(value => value + 1), isReserved: (id: string) => current.reserved.includes(id) };
}
