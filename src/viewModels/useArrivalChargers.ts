import { useEffect, useRef, useState } from 'react';
import { type RoutePoint } from '../models/RouteProgress';
import { getArrivalChargers, type ArrivalCharger } from '../services/ArrivalChargingService';

export function useArrivalChargers(point: RoutePoint | null, token: string | null, focused: boolean) {
  const [rows, setRows] = useState<ArrivalCharger[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const source = useRef('');
  useEffect(() => {
    let alive = true;
    const key = JSON.stringify([point?.latitude, point?.longitude, token, focused]);
    if (source.current !== key) { setRows([]); source.current = key; }
    setWarnings([]); setError(''); setLoading(false);
    if (!focused || !token) return;
    if (!point) {
      setError('The arrival location is unavailable. Return to the route and try again.');
      return;
    }
    setLoading(true);
    getArrivalChargers(point)
      .then(result => { if (alive) { setRows(result.rows); setWarnings(result.warnings); } })
      .catch(() => { if (alive) setError('Could not load nearby chargers. Check your connection and try again.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [point?.latitude, point?.longitude, token, focused, revision]);
  return { rows, warnings, error, loading, reload: () => setRevision(value => value + 1) };
}
