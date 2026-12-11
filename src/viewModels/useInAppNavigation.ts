import { useEffect, useRef, useState, type RefObject } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import * as Location from 'expo-location';
import { distanceMetres, routeProgress, type RoutePoint } from '../models/RouteProgress';
import { requestNavigationRoute } from '../services/ReroutingService';
import { guidanceProgress, type NavigationGuidance, type UpcomingTurn } from '../models/NavigationGuidance';
import { useNavigationHeading } from './useNavigationHeading';
import { routeFacingHint, type HeadingFix } from '../models/NavigationHeading';

type NavigationRoute = { path: RoutePoint[]; destination: RoutePoint; charger: RoutePoint | null;
  guidance?: NavigationGuidance | null; durationSeconds?: number | null; arrivalOnly?: boolean;
  arrivalRadiusMetres?: number; chargerArrivalRadiusMetres?: number };
type Fix = RoutePoint & { heading: number; speed: number | null; accuracy: number; timestamp: number };
function currentFix(value: (Partial<RoutePoint> & HeadingFix) | null | undefined): Fix | null {
  if (!value) return null;
  const { latitude, longitude, accuracy, heading, speed, timestamp } = value;
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90
    || typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180
    || typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100
    || typeof timestamp !== 'number' || !Number.isFinite(timestamp) || Date.now() - timestamp > 15000 || timestamp > Date.now() + 5000) return null;
  return { latitude, longitude, accuracy, heading: heading ?? -1, speed: speed ?? null, timestamp };
}
function readFix(location: Location.LocationObject): Fix | null {
  return currentFix({ ...location.coords, timestamp: location.timestamp });
}
const initial = {
  active: false, loading: false, error: '', fix: null as Fix | null, arrived: false,
  atCharger: false, passedCharger: false, remaining: null as number | null, offRoute: false,
  remainingPath: null as RoutePoint[] | null,
  rerouting: false, rerouteError: '', rerouteNotice: '',
  furthestTravelled: null as number | null, wrongWay: false,
  remainingSeconds: null as number | null, upcomingTurn: null as UpcomingTurn | null,
};

function updateProgress(route: NavigationRoute, path: RoutePoint[], previous: typeof initial, fix: Fix,
  guidance: NavigationGuidance | null, durationSeconds: number | null) {
  const progress = routeProgress(path, fix);
  const stopPending = !!route.charger && !previous.passedCharger;
  const target = stopPending ? route.charger! : route.destination;
  const arrivalRadius = (stopPending ? route.chargerArrivalRadiusMetres : route.arrivalRadiusMetres) === 100 ? 100 : 40;
  const atTarget = fix.accuracy <= 50 && distanceMetres(fix, target) <= arrivalRadius;
  const stopProgress = stopPending ? routeProgress(path, target) : null;
  const awayFromRoad = !!progress && progress.offRoute > Math.max(75, fix.accuracy * 2);
  // Distance from the line alone cannot detect driving backwards along that line.
  // Use substantial progress loss with accurate GPS to ignore small position jitter.
  const furthestTravelled = progress && !awayFromRoad && fix.accuracy <= 50
    ? Math.max(previous.furthestTravelled ?? progress.travelled, progress.travelled)
    : previous.furthestTravelled;
  const wrongWay = !atTarget && !awayFromRoad && fix.accuracy <= 50 && !!progress
    && furthestTravelled !== null && furthestTravelled - progress.travelled > Math.max(100, fix.accuracy * 3);
  // An arrival view has no road geometry. If the driver leaves, obtain real
  // directions from the new position instead of keeping the arrival action.
  const needsRoute = route.arrivalOnly && !progress && fix.accuracy <= 50;
  const offRoute = !atTarget && (awayFromRoad || wrongWay || !!needsRoute);
  const remaining = progress ? Math.max(0, (stopProgress?.travelled ?? (progress.travelled + progress.remaining)) - progress.travelled) : null;
  const instructions = progress ? guidanceProgress(guidance, progress.travelled, progress.travelled + progress.remaining, stopPending)
    : { remainingSeconds: null, upcomingTurn: null };
  const estimatedSeconds = instructions.remainingSeconds ?? (progress && remaining !== null && durationSeconds !== null
    && progress.travelled + progress.remaining > 0 ? durationSeconds * remaining / (progress.travelled + progress.remaining) : null);
  return { ...previous, loading: false, error: '', fix,
    arrived: !stopPending && atTarget, atCharger: stopPending && atTarget,
    remaining,
    remainingSeconds: atTarget ? 0 : offRoute ? null : estimatedSeconds,
    upcomingTurn: atTarget || offRoute ? null : instructions.upcomingTurn,
    offRoute, wrongWay, furthestTravelled, rerouteError: offRoute ? previous.rerouteError : '',
    remainingPath: !stopPending && atTarget ? [] : progress && !offRoute ? progress.remainingPath
      : previous.remainingPath?.length ? previous.remainingPath : path };
}

export function useInAppNavigation(route: NavigationRoute | null, mapRef: RefObject<any>, previewFix?: (HeadingFix & Partial<RoutePoint>) | null,
  trackMapLocation = false, followMapLocation = false) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [state, setState] = useState(initial);
  const orientation = useNavigationHeading(state.fix ?? previewFix,
    focused && foreground && (!!state.fix || !!previewFix || state.active));
  const [locating, setLocating] = useState(false);
  const [rerouteCycle, setRerouteCycle] = useState(0);
  const [trackingCycle, setTrackingCycle] = useState(0);
  const actionVersion = useRef(0);
  const pendingAction = useRef(false);
  const lastCamera = useRef<{ time: number; fix: Fix } | null>(null);
  const mapReady = useRef(false);
  const currentPath = useRef(route?.path ?? []);
  const currentGuidance = useRef(route?.guidance ?? null);
  const currentDuration = useRef(route?.durationSeconds ?? null);
  const latestFix = useRef<Fix | null>(null);
  const rerouteVersion = useRef(0);
  const rerouteRequest = useRef<AbortController | null>(null);
  const rerouteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAttempt = useRef<number | null>(null);
  const live = useRef({ route, state, focused, foreground });
  live.current = { route, state, focused, foreground };
  const cancelReroute = () => {
    rerouteVersion.current++;
    rerouteRequest.current?.abort();
    rerouteRequest.current = null;
    if (rerouteTimer.current !== null) clearTimeout(rerouteTimer.current);
    rerouteTimer.current = null;
  };
  useEffect(() => {
    const listener = AppState.addEventListener('change', next => {
      setForeground(next === 'active');
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    setState(previous => ({ ...initial, fix: trackMapLocation ? previous.fix : null, active: !!route?.arrivalOnly, arrived: !!route?.arrivalOnly }));
    setLocating(false);
    lastCamera.current = null;
    currentPath.current = route?.path ?? [];
    currentGuidance.current = route?.guidance ?? null;
    currentDuration.current = route?.durationSeconds ?? null;
    latestFix.current = null;
    lastAttempt.current = null;
  }, [route]);
  useEffect(() => {
    setState(previous => previous.rerouting ? { ...previous, rerouting: false } : previous);
    return cancelReroute;
  }, [route, focused, foreground, state.active, state.arrived, state.atCharger, state.passedCharger]);
  useEffect(() => {
    if (!focused) setLocating(false);
    return () => {
      actionVersion.current++;
      pendingAction.current = false;
    };
  }, [route, focused]);
  useEffect(() => {
    if ((!state.active && !trackMapLocation) || (state.active && !route) || !focused || !foreground) return;
    let alive = true;
    let subscription: Location.LocationSubscription | undefined;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const retryTracking = () => {
      if (!trackMapLocation || retry) return;
      retry = setTimeout(() => { if (alive) setTrackingCycle(value => value + 1); }, 10000);
    };
    setState(previous => ({ ...previous, loading: true, error: '' }));
    const watch = async () => {
      try {
        // Resuming the app may restart this effect. Only read permission here:
        // requesting it on Android can itself background and resume the app.
        const permission = await Location.getForegroundPermissionsAsync();
        if (!alive) return;
        if (!permission.granted) {
          setState(previous => ({ ...previous, active: false, loading: false,
            error: trackMapLocation ? 'Allow location access in phone settings to track your position.' : 'Allow location access to navigate inside the app.' }));
          retryTracking();
          return;
        }
        waiting = setTimeout(() => {
          if (alive) setState(previous => ({ ...previous, loading: false, error: 'Waiting for a GPS signal. Move to an open area.' }));
          retryTracking();
        }, 15000);
        subscription = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.High, distanceInterval: trackMapLocation ? 0 : 5, timeInterval: 2000,
          mayShowUserSettingsDialog: false,
        }, location => {
          if (!alive) return;
          const fix = readFix(location);
          if (!fix) {
            cancelReroute();
            setState(previous => ({ ...previous, loading: false, rerouting: false, error: 'GPS accuracy is low. Waiting for a better position.' }));
            return;
          }
          clearTimeout(waiting);
          clearTimeout(retry); retry = undefined;
          if (!state.active && latestFix.current && fix.timestamp < latestFix.current.timestamp) return;
          latestFix.current = fix;
          setState(previous => previous.active && route
            ? updateProgress(route, currentPath.current, previous, fix, currentGuidance.current, currentDuration.current)
            : { ...previous, fix, loading: false, error: '' });
        }, () => {
          if (alive) {
            cancelReroute();
            setState(previous => ({ ...previous, loading: false, rerouting: false, error: 'Location updates stopped. Check that GPS is enabled.' }));
            retryTracking();
          }
        });
        if (!alive) subscription.remove();
      } catch {
        if (alive) setState(previous => ({ ...previous, active: false, loading: false, error: 'Could not start GPS navigation. Check location access and try again.' }));
        retryTracking();
      }
    };
    void watch();
    return () => {
      alive = false;
      clearTimeout(waiting);
      clearTimeout(retry);
      subscription?.remove();
    };
  }, [route, focused, foreground, state.active, trackMapLocation, trackingCycle]);
  const canReroute = state.active && !state.arrived && !state.atCharger && state.offRoute && route && focused && foreground;
  const reroute = async (refreshPosition = false) => {
    const { state: navigation, route: targetRoute, focused: isFocused, foreground: isForeground } = live.current;
    if (!navigation.active || navigation.arrived || navigation.atCharger || !navigation.offRoute
      || !targetRoute || !isFocused || !isForeground || rerouteRequest.current) return;
    if (rerouteTimer.current !== null) clearTimeout(rerouteTimer.current);
    rerouteTimer.current = null;
    const controller = new AbortController();
    rerouteRequest.current = controller;
    const version = ++rerouteVersion.current;
    lastAttempt.current = Date.now();
    let positionTimeout: ReturnType<typeof setTimeout> | undefined;
    let checkingPosition = true;
    setState(previous => ({ ...previous, error: '', rerouting: true, rerouteError: '', rerouteNotice: '' }));
    try {
      // The watcher has just supplied our position. Do not wait for another GPS
      // acquisition when it is already accurate and fresh enough to route from.
      let confirmed = latestFix.current;
      if (refreshPosition || !confirmed || confirmed.accuracy > 50 || Date.now() - confirmed.timestamp > 5000) {
        const location = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
          new Promise<never>((_, reject) => {
            positionTimeout = setTimeout(() => reject(new Error('GPS confirmation timed out')), 10000);
          }),
        ]);
        clearTimeout(positionTimeout);
        if (version !== rerouteVersion.current || AppState.currentState !== 'active') return;
        const received = readFix(location);
        const latest = latestFix.current;
        confirmed = received && latest && latest.timestamp > received.timestamp ? latest : received;
      }
      if (!confirmed || confirmed.accuracy > 50) throw new Error('GPS confirmation is inaccurate');
      latestFix.current = confirmed;
      const progressNow = updateProgress(targetRoute, currentPath.current, navigation, confirmed, currentGuidance.current, currentDuration.current);
      setState(previous => updateProgress(targetRoute, currentPath.current, previous, confirmed, currentGuidance.current, currentDuration.current));
      if (!progressNow.offRoute || progressNow.arrived || progressNow.atCharger) return;
      checkingPosition = false;
      const point = { latitude: confirmed.latitude, longitude: confirmed.longitude };
      const pendingStop = targetRoute.charger && !navigation.passedCharger ? [targetRoute.charger] : [];
      const directions = await requestNavigationRoute([point, ...pendingStop, targetRoute.destination], controller.signal);
      const { path } = directions;
      if (version !== rerouteVersion.current) return;
      const fix = latestFix.current;
      const progress = fix && routeProgress(path, fix);
      if (!fix || Date.now() - fix.timestamp > 15000 || !progress || progress.offRoute > Math.max(75, fix.accuracy * 2)) {
        throw new Error('Your position changed while updating the route. Please retry.');
      }
      currentPath.current = path;
      currentGuidance.current = directions.guidance;
      currentDuration.current = directions.durationSeconds;
      lastAttempt.current = null;
      setState(previous => ({ ...updateProgress(targetRoute, path, { ...previous, furthestTravelled: null }, fix, directions.guidance, directions.durationSeconds), rerouting: false,
        rerouteError: '', rerouteNotice: 'Route updated from your current position.' }));
    } catch (reason: any) {
      if (version !== rerouteVersion.current) return;
      const validation = reason?.response?.data?.errors;
      const message = validation && Object.values(validation).flat().find(value => typeof value === 'string');
      const error = message || (reason?.response?.status === 429 ? 'Please wait a minute before updating the route again.'
        : checkingPosition ? 'Could not confirm your GPS position. Check location services and tap Retry route.'
        : 'Could not update your route. Check your connection and tap Retry route.');
      setState(previous => ({ ...previous, rerouting: false, rerouteError: error }));
    } finally {
      clearTimeout(positionTimeout);
      if (version === rerouteVersion.current) {
        rerouteRequest.current = null;
        setState(previous => previous.rerouting ? { ...previous, rerouting: false } : previous);
        setRerouteCycle(value => value + 1);
      }
    }
  };
  useEffect(() => {
    if (!canReroute || state.error) {
      if (rerouteRequest.current || rerouteTimer.current !== null) {
        cancelReroute();
        setState(previous => ({ ...previous, rerouting: false }));
      }
      return;
    }
    if (rerouteRequest.current || rerouteTimer.current !== null) return;
    const delay = lastAttempt.current === null ? 0 : Math.max(0, 30000 - (Date.now() - lastAttempt.current));
    if (delay === 0) {
      void reroute();
      return;
    }
    rerouteTimer.current = setTimeout(() => {
      rerouteTimer.current = null;
      void reroute();
    }, delay);
  }, [state.fix, state.offRoute, state.error, state.active, state.arrived, state.atCharger, state.passedCharger, route, focused, foreground, rerouteCycle]);
  const moveCamera = (fix: Fix, zoomToUser = false) => {
    if (!mapReady.current || !mapRef.current) return;
    mapRef.current.animateCamera({
      center: { latitude: fix.latitude, longitude: fix.longitude },
      ...(trackMapLocation && !state.active
        ? { pitch: 0, ...(!lastCamera.current || zoomToUser ? { zoom: 17 } : {}) }
        : { ...(orientation.heading !== null ? { heading: orientation.heading } : {}), pitch: 45, zoom: 17 }),
    }, { duration: 500 });
    lastCamera.current = { time: Date.now(), fix };
  };
  const locate = async (startNavigation: boolean) => {
    if (pendingAction.current || !focused) return;
    if (startNavigation && (!route || (route.path.length < 2 && !route.arrivalOnly))) {
      setState({ ...initial, error: 'Wait for the route to load before starting navigation.' });
      return;
    }
    pendingAction.current = true;
    const version = ++actionVersion.current;
    setLocating(true);
    setState(previous => ({ ...previous, error: '' }));
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (version !== actionVersion.current) return;
      if (!permission.granted) permission = await Location.requestForegroundPermissionsAsync();
      if (version !== actionVersion.current) return;
      if (!permission.granted) throw new Error('Allow location access to use your GPS position.');
      if (startNavigation) {
        cancelReroute();
        currentPath.current = route!.path;
        currentGuidance.current = route!.guidance ?? null;
        currentDuration.current = route!.durationSeconds ?? null;
        lastAttempt.current = null;
        setState(previous => ({ ...initial, fix: previous.fix, active: true, loading: true }));
        return;
      }
      const location = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Waiting for a GPS signal. Move to an open area and tap recenter again.')), 15000);
        }),
      ]);
      if (version !== actionVersion.current) return;
      const fix = readFix(location);
      if (!fix) throw new Error('GPS accuracy is low. Move to an open area and tap recenter again.');
      setState(previous => previous.active && route ? updateProgress(route, currentPath.current, previous, fix, currentGuidance.current, currentDuration.current)
        : { ...previous, fix, error: '' });
      latestFix.current = fix;
      moveCamera(fix);
    } catch (error) {
      if (version === actionVersion.current) setState(previous => ({ ...previous,
        error: error instanceof Error ? error.message : 'Could not get your GPS position. Check location access and try again.' }));
    } finally {
      clearTimeout(timeout);
      if (version === actionVersion.current) {
        pendingAction.current = false;
        setLocating(false);
      }
    }
  };
  const recenter = async () => {
    if (pendingAction.current || !focused || !foreground) return;
    // Camera-only recentering can reuse the newest validated position. The
    // watcher keeps it moving; obtaining GPS again delays an otherwise instant tap.
    const fix = [latestFix.current, state.fix, previewFix].map(currentFix)
      .filter((value): value is Fix => value !== null).sort((a, b) => b.timestamp - a.timestamp)[0];
    if (fix) { moveCamera(fix, true); return; }
    return locate(false);
  };
  const canContinueCharging = state.active && (state.arrived || state.atCharger) && !state.loading
    && !state.error && !locating && focused && foreground;
  const confirmChargingArrival = async (): Promise<RoutePoint | null> => {
    if (!canContinueCharging || !route || pendingAction.current) return null;
    pendingAction.current = true;
    const version = ++actionVersion.current;
    const target = route.charger && !state.passedCharger ? route.charger : route.destination;
    const requestedAt = Date.now();
    setLocating(true);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const permission = await Location.getForegroundPermissionsAsync();
      if (version !== actionVersion.current || AppState.currentState !== 'active') return null;
      if (!permission.granted) throw new Error('Allow location access to confirm that you are at the destination.');
      const location = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Could not confirm your position. Check GPS and try again.')), 15000);
        }),
      ]);
      if (version !== actionVersion.current || AppState.currentState !== 'active') return null;
      const received = readFix(location);
      const latest = latestFix.current;
      const fix = received ? latest && latest.timestamp > received.timestamp ? latest : received
        : latest && latest.timestamp >= requestedAt ? latest : null;
      if (!fix || fix.accuracy > 50 || Date.now() - fix.timestamp > 5000) {
        throw new Error('Could not confirm a current, accurate GPS position. Tap recenter and try again.');
      }
      latestFix.current = fix;
      setState(previous => updateProgress(route, currentPath.current, previous, fix, currentGuidance.current, currentDuration.current));
      const radius = (route.charger && !state.passedCharger ? route.chargerArrivalRadiusMetres : route.arrivalRadiusMetres) === 100 ? 100 : 40;
      if (distanceMetres(fix, target) > radius) {
        throw new Error('You are no longer near the destination. Return to it before continuing to charging.');
      }
      return target;
    } catch (error) {
      if (version === actionVersion.current) setState(previous => ({ ...previous, arrived: false, atCharger: false,
        error: error instanceof Error ? error.message : 'Could not confirm your position. Check GPS and try again.' }));
      return null;
    } finally {
      clearTimeout(timeout);
      if (version === actionVersion.current) { pendingAction.current = false; setLocating(false); }
    }
  };
  useEffect(() => {
    if (!focused || !foreground) { mapReady.current = false; lastCamera.current = null; }
  }, [focused, foreground]);
  useEffect(() => {
    if ((!state.active && !(trackMapLocation && followMapLocation)) || !state.fix || !focused || !foreground) return;
    const previous = lastCamera.current;
    if (previous && (Date.now() - previous.time < 2500 || distanceMetres(previous.fix, state.fix) < 5)) return;
    moveCamera(state.fix);
  }, [state.active, state.fix, focused, foreground, mapRef, trackMapLocation, followMapLocation]);
  return {
    ...state,
    heading: orientation.heading,
    facingHint: state.active && state.fix && !orientation.moving && !state.offRoute && !state.arrived && !state.atCharger
      ? routeFacingHint(currentPath.current, state.fix, orientation.heading) : null,
    locating,
    canContinueCharging,
    confirmChargingArrival,
    visible: focused && foreground,
    onMapReady: () => {
      mapReady.current = true;
      const fix = currentFix(state.fix) ?? currentFix(previewFix);
      if (fix && (!trackMapLocation || state.active || followMapLocation)) moveCamera(fix, true);
    },
    recenter,
    start: () => locate(true),
    retryRoute: () => reroute(true),
    stop: () => {
      cancelReroute();
      currentPath.current = route?.path ?? [];
      actionVersion.current++;
      pendingAction.current = false;
      setLocating(false);
      setState(previous => ({ ...previous, active: false, loading: false, rerouting: false }));
    },
    continueAfterCharging: () => {
      cancelReroute();
      actionVersion.current++;
      pendingAction.current = false;
      setLocating(false);
      setState(previous => {
        const continued = { ...previous, passedCharger: true, atCharger: false, rerouting: false,
          upcomingTurn: null, remainingSeconds: null };
        return previous.fix && route ? updateProgress(route, currentPath.current, continued, previous.fix,
          currentGuidance.current, currentDuration.current) : continued;
      });
    },
  };
}
