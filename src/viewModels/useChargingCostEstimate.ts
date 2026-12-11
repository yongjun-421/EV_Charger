import { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { calculateChargingEstimate, fetchEstimateOptions, estimateError, estimateInputError,
  type EstimateSource, type EstimateMode, type EstimateLocation, type ChargingEstimate } from '../services/ChargingEstimateService';
import { refreshRoamingCatalog } from '../services/RoamingService';

export function useChargingCostEstimate(source: EstimateSource, locationId: string, initialConnectorId: string) {
  const focused = useIsFocused();
  const [location, setLocation] = useState<EstimateLocation | null>(null);
  const [selected, setSelected] = useState(initialConnectorId);
  const [mode, setMode] = useState<EstimateMode>('energy');
  const [value, setValue] = useState('');
  const [quote, setQuote] = useState<ChargingEstimate | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const active = useRef(false), sequence = useRef(0), working = useRef(false);
  const calculation = useRef<AbortController | null>(null);
  const clear = () => {
    ++sequence.current; calculation.current?.abort(); calculation.current = null; working.current = false;
    setQuote(null); setError(''); setBusy(false);
  };
  useEffect(() => {
    active.current = focused; clear();
    if (!focused) return;
    let alive = true; const controller = new AbortController();
    setLocation(null); setLoading(true);
    const load = async () => {
      try {
        if (!locationId) throw Error('Choose a charger to estimate its cost.');
        if (source === 'ocpi' && revision > 0) await refreshRoamingCatalog();
        if (!alive) return;
        const next = await fetchEstimateOptions(source, locationId, controller.signal);
        if (!alive) return;
        setLocation(next);
        setSelected(previous => previous && next.connectors.some(c => c.id === previous) ? previous
          : initialConnectorId || next.connectors.find(c => c.can_estimate)?.id || next.connectors[0]?.id || '');
      } catch (e) { if (alive) setError(estimateError(e)); }
      finally { if (alive) setLoading(false); }
    };
    void load();
    return () => { alive = false; active.current = false; ++sequence.current; controller.abort(); calculation.current?.abort(); working.current = false; };
  }, [source, locationId, initialConnectorId, revision, focused]);
  const calculate = async () => {
    if (!active.current || loading || working.current || !location) return;
    const connector = location.connectors.find(c => c.id === selected);
    if (!connector?.can_estimate) { setError(connector?.unavailable_reason || 'Choose a connector to estimate its cost.'); return; }
    const invalid = estimateInputError(mode, value); if (invalid) { setQuote(null); setError(invalid); return; }
    const version = ++sequence.current; const controller = new AbortController(); calculation.current = controller;
    working.current = true; setBusy(true); setError(''); setQuote(null);
    try {
      const result = await calculateChargingEstimate(source, locationId, selected, mode, value, controller.signal);
      if (active.current && sequence.current === version) setQuote(result);
    } catch (e) { if (active.current && sequence.current === version) setError(estimateError(e)); }
    finally { if (active.current && sequence.current === version) { working.current = false; setBusy(false); calculation.current = null; } }
  };
  return { location, connector: location?.connectors.find(c => c.id === selected), mode, value, quote, loading, busy, error, calculate,
    select: (id: string) => { if (id !== selected) { clear(); setSelected(id); } }, changeMode: (next: EstimateMode) => { if (next !== mode) { clear(); setMode(next); setValue(''); } },
    changeValue: (next: string) => { clear(); setValue(next); }, refresh: () => { clear(); setRevision(n => n + 1); } };
}
