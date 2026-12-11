import { useEffect, useState } from 'react';
import { type RoutePoint } from '../models/RouteProgress';
import { requestNavigationRoute, type NavigationDirections } from '../services/ReroutingService';

export function useMapDirections(origin: RoutePoint | null, destination: RoutePoint | null, token: string | null) {
  const [result, setResult] = useState<{ key: string; directions: NavigationDirections } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([origin?.latitude, origin?.longitude, destination?.latitude, destination?.longitude, token]);
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    setResult(null); setError(''); setLoading(false);
    if (!origin || !destination || !token) return;
    setLoading(true);
    requestNavigationRoute([origin, destination], controller.signal)
      .then(directions => { if (alive) setResult({ key, directions }); })
      .catch(() => { if (alive) setError('Could not load road directions. Check your connection and retry.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; controller.abort(); };
  }, [key, revision]);
  return { directions: result?.key === key ? result.directions : null, loading, error, retry: () => setRevision(value => value + 1) };
}
