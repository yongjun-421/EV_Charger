import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import * as Location from 'expo-location';
import { chargingFixError, chargingProximity, type ChargingFix } from '../models/ChargingProximity';
import type { RoutePoint } from '../models/RouteProgress';
import { readChargingFix } from '../services/ChargingLocationService';

export function useChargingProximity(target: RoutePoint | null) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [revision, setRevision] = useState(0);
  const [now, setNow] = useState(Date.now());
  const latitude = target?.latitude, longitude = target?.longitude;
  const key = `${latitude}:${longitude}`;
  const [state, setState] = useState<{ key: string; fix: ChargingFix | null; error: string; checking: boolean }>({ key, fix: null, error: '', checking: true });
  const live = useRef({ focused, foreground, key }); live.current = { focused, foreground, key };
  const latest = useRef<{ key: string; fix: ChargingFix | null }>({ key, fix: null });
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const subscription = AppState.addEventListener('change', next => setForeground(next === 'active'));
    return () => { mounted.current = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    ++generation.current;
    let alive = true; let watch: Location.LocationSubscription | undefined; let retry: ReturnType<typeof setTimeout> | undefined;
    latest.current = { key, fix: null };
    if (!focused || !foreground || latitude === undefined || longitude === undefined) {
      setState({ key, fix: null, error: '', checking: false }); return;
    }
    setState({ key, fix: null, error: '', checking: true });
    const accept = (fix: ChargingFix) => {
      if (!alive) return;
      const previous = latest.current.fix;
      // An initial one-shot request can finish after a newer watch update.
      if (previous && (!Number.isFinite(fix.timestamp) || fix.timestamp < previous.timestamp)) return;
      latest.current = { key, fix };
      setNow(Date.now()); setState({ key, fix, error: '', checking: false });
    };
    let reading = false;
    const refresh = async () => {
      if (!alive || reading) return;
      reading = true;
      try { accept(await readChargingFix(false)); }
      catch (error) {
        // A failed one-shot request must not hide a fresh watch reading.
        if (alive && chargingFixError(latest.current.fix)) setState(previous => ({ ...previous, checking: false,
          error: error instanceof Error ? error.message : 'Could not check your location. Retrying automatically.' }));
      } finally { reading = false; }
    };
    let watching = false;
    void (async () => {
      try {
        // Watch setup never prompts, avoiding permission-dialog/background loops.
        const permission = await Location.getForegroundPermissionsAsync();
        if (!alive) return;
        if (!permission.granted) throw Error('Allow location access in phone settings. Your location will update automatically when you return.');
        watch = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 0, timeInterval: 5000, mayShowUserSettingsDialog: false }, position => accept({
          latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy as number, timestamp: position.timestamp,
        }));
        if (!alive) { watch.remove(); return; }
        watching = true;
        await refresh();
      } catch (error) { if (alive) {
        setState(previous => ({ ...previous, checking: false, error: error instanceof Error ? error.message : 'Could not check your location. Retrying automatically.' }));
        retry = setTimeout(() => { if (alive) setRevision(value => value + 1); }, 10000);
      } }
    })();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    // Some Android providers stop watch callbacks while the phone is stationary.
    // Renew before the 15-second freshness limit instead of waiting for movement.
    const renewal = setInterval(() => {
      const fix = latest.current.fix;
      if (watching && (!fix || chargingFixError(fix) || Date.now() - fix.timestamp >= 10000)) void refresh();
    }, 5000);
    return () => { alive = false; watch?.remove(); clearInterval(clock); clearInterval(renewal); clearTimeout(retry); };
  }, [focused, foreground, latitude, longitude, revision]);
  const checkNow = async () => {
    const expectedKey = key;
    const expectedGeneration = generation.current;
    const current = () => mounted.current && live.current.focused && live.current.foreground && live.current.key === expectedKey
      && generation.current === expectedGeneration;
    if (!current()) throw Error('Open the charger again to check your location.');
    let fix = latest.current.key === key ? latest.current.fix : null;
    if (!fix || chargingFixError(fix) || Date.now() - fix.timestamp > 5000) {
      try {
        const requested = await readChargingFix();
        const watched = latest.current.key === key ? latest.current.fix : null;
        fix = watched && watched.timestamp > requested.timestamp ? watched : requested;
      } catch (error) {
        if (!current()) throw Error('Open the charger again to check your location.');
        fix = latest.current.key === key ? latest.current.fix : null;
        if (chargingFixError(fix)) {
          setNow(Date.now()); setState({ key, fix, checking: false,
            error: error instanceof Error ? error.message : 'Could not check your location. Retrying automatically.' });
          throw error;
        }
      }
    }
    if (!current()) throw Error('Open the charger again to check your location.');
    const result = chargingProximity(target, fix);
    latest.current = { key, fix };
    setNow(Date.now()); setState({ key, fix, error: '', checking: false });
    if (result.blockReason) throw Error(result.blockReason);
    return fix!;
  };
  const data = state.key === key ? state : { fix: null, error: '', checking: true };
  const result = chargingProximity(target, data.fix, now);
  return { ...result, checking: data.checking, checkNow,
    blockReason: !focused || !foreground ? 'Return to the app to check your location.' : data.checking ? 'Checking your distance from this charger…' : data.error || result.blockReason };
}
