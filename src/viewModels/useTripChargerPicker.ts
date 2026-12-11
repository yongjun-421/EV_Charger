import { useEffect, useState } from 'react';
import { getTripChargers, type TripCharger } from '../services/TripChargerService';
const emptyChargers: TripCharger[] = [];
const emptyWarnings: string[] = [];

export function useTripChargerPicker(token: string | null) {
  const [result, setResult] = useState<{ owner: string; chargers: TripCharger[]; warnings: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selectedKey, setSelectedKey] = useState('');
  useEffect(() => {
    let alive = true;
    setResult(null); setSelectedKey(''); setError(''); setLoading(false);
    if (!token) return;
    setLoading(true);
    getTripChargers().then(value => { if (alive) setResult({ owner: token, ...value }); })
      .catch(() => { if (alive) setError('Could not load chargers. Check your connection and retry.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token, revision]);
  const chargers = result?.owner === token ? result.chargers : emptyChargers;
  return {
    chargers, warnings: result?.owner === token ? result.warnings : emptyWarnings, loading, error,
    selected: chargers.find(charger => `${charger.source}:${charger.id}` === selectedKey) ?? null,
    select: (charger: TripCharger) => setSelectedKey(`${charger.source}:${charger.id}`),
    clearSelection: () => setSelectedKey(''),
    reload: () => setRevision(value => value + 1),
  };
}
