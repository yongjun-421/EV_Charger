import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { getSavedTripRoute } from '../services/SavedTripService';

export function useSavedTripNavigation(token: string | null, focused: boolean) {
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const version = useRef(0);
  useEffect(() => {
    version.current++;
    busy.current = false;
    setOpeningId(null); setError('');
    return () => { version.current++; busy.current = false; };
  }, [token, focused]);
  const open = async (id: number) => {
    if (!token || !focused || busy.current) return;
    busy.current = true;
    const request = ++version.current;
    setOpeningId(id); setError('');
    try {
      const data = await getSavedTripRoute(id);
      if (request !== version.current) return;
      router.push({ pathname: '/maproute', params: {
        apiData: JSON.stringify(data), vehicleId: String(data.vehicle_id),
        startBattery: String(data.start_battery_percent), endBattery: String(data.end_battery_percent),
      } });
    } catch (reason: any) {
      if (request !== version.current) return;
      const validation = reason?.response?.data?.errors;
      const message = validation && Object.values(validation).flat().find(value => typeof value === 'string');
      setError(message || reason?.response?.data?.message || reason?.message || 'Could not open this saved route. Please try again.');
    } finally {
      if (request === version.current) { busy.current = false; setOpeningId(null); }
    }
  };
  return { openingId, error, open };
}
