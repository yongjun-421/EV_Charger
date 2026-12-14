import { useEffect, useRef, useState } from 'react';
import type { TariffLocation } from '../models/TariffModel';
import { fetchTariffLocation, tariffErrorMessage } from '../services/TariffService';
import { refreshRoamingCatalog, roamingError } from '../services/RoamingService';
import { useIsFocused } from '@react-navigation/native';
import { preferredConnectorId } from '../models/DemoChargingAvailability';

export function useTariffViewModel(isDemo: boolean, locationId: string, refreshOnFocus = false, requestedConnectorId = '') {
  const focused = useIsFocused();
  const [location, setLocation] = useState<TariffLocation | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const lastSource = useRef('');
  const lastLoad = useRef<{ key: string; revision: number } | null>(null);

  useEffect(() => {
    if (!focused) return;
    let current = true;
    setLoading(true);
    setLocation(null);
    setError(null);
    const key = (isDemo ? 'demo' : `api:${locationId}`) + (requestedConnectorId ? `:connector:${requestedConnectorId}` : '');
    const manualReload = lastLoad.current?.key === key && lastLoad.current.revision !== revision;
    lastLoad.current = { key, revision };
    if (lastSource.current !== key) setSelectedId(requestedConnectorId);
    lastSource.current = key;
    if (!isDemo && !locationId) {
      setError('Select a station to view its tariff.');
      setLoading(false);
      return;
    }
    const source = isDemo ? { mode: 'demo' as const } : { mode: 'api' as const, locationId };
    const load = async () => {
      let data = await fetchTariffLocation(source);
      if (current && refreshOnFocus && !manualReload && !isDemo && data.is_simulated) {
        try {
          const message = await refreshRoamingCatalog();
          if (!current) return data;
          setNotice(message);
          data = await fetchTariffLocation(source);
        } catch (reason) {
          if (current) setNotice(roamingError(reason));
          data = { ...data, stale: true, warning: 'Could not verify current availability. Tap Refresh provider information to try again.' };
        }
      }
      return data;
    };
    load()
      .then(data => {
        if (!current) return;
        setLocation(data);
        setSelectedId(previous => requestedConnectorId && previous === requestedConnectorId
          ? requestedConnectorId : preferredConnectorId(data, previous));
      })
      .catch(reason => { if (current) setError(tariffErrorMessage(reason)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [isDemo, locationId, revision, focused, refreshOnFocus, requestedConnectorId]);

  // Recheck bay occupancy without clearing the selection or interrupting battery entry.
  useEffect(() => {
    if (!focused || !refreshOnFocus || isDemo || loading || isRefreshing || !location?.is_simulated || location.id !== locationId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const data = await fetchTariffLocation({ mode: 'api', locationId });
        if (active && data.id === locationId) setLocation(data);
      } catch {
        if (active) setLocation(old => old && { ...old, stale: true });
      } finally {
        if (active) timer = setTimeout(check, 5000);
      }
    };
    timer = setTimeout(check, 5000);
    return () => { active = false; clearTimeout(timer); };
  }, [focused, refreshOnFocus, isDemo, locationId, location?.id, location?.is_simulated, loading, isRefreshing, revision, selectedId]);

  return {
    location, loading, error, notice, isRefreshing,
    connector: location?.connectors.find(c => c.id === selectedId),
    requestedConnectorMissing: !!location && !!requestedConnectorId && selectedId === requestedConnectorId
      && !location.connectors.some(c => c.id === requestedConnectorId),
    selectConnector: setSelectedId,
    reload: async () => {
      if (refreshing.current) return;
      refreshing.current = true;
      setIsRefreshing(true);
      setNotice('');
      try {
        if (!isDemo) {
          const message = await refreshRoamingCatalog();
          if (mounted.current) setNotice(message);
        }
        if (mounted.current) setRevision(value => value + 1);
      } catch (reason) {
        if (mounted.current) {
          setNotice(roamingError(reason));
          setLocation(previous => previous ? { ...previous, stale: true, warning: 'Could not refresh. These are previously loaded prices.' } : previous);
        }
      } finally { refreshing.current = false; if (mounted.current) setIsRefreshing(false); }
    },
  };
}
