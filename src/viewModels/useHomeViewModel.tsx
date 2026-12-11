import { useState, useEffect, useCallback, useRef } from 'react';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import apiClient, { apiNow } from '~/api/client';
import { useAuth } from '~/context/AuthContext';
import { useOngoingDemoSession } from './useOngoingDemoSession';
import { useChargingDashboard } from './useChargingDashboard';
import { BookmarkService } from '../services/BookmarkService';
import { usePartnerReservations } from './usePartnerReservations';
import { useHomeChargingStop } from './useHomeChargingStop';
import { Alert, AppState } from 'react-native';

export const useHomeViewModel = () => {
  const { user, token } = useAuth();
  const isFocused = useIsFocused();
  const [demoRefreshKey, setDemoRefreshKey] = useState(0);
  const demo = useOngoingDemoSession(user && token ? token : null, isFocused, demoRefreshKey);
  const chargingDashboard = useChargingDashboard(user && token ? token : null, isFocused, demoRefreshKey);
  const partnerBookings = usePartnerReservations(user && token ? token : null, isFocused);
  
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  const [bookmarks, setBookmarks] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const libraryOwner = user && token ? token : null;
  const liveOwner = useRef(libraryOwner); liveOwner.current = libraryOwner;
  const libraryRequest = useRef(0);
  const [loadedOwner,setLoadedOwner] = useState<string | null>(null);
  const dataOwner = useRef<string | null>(null);
  const liveFocus = useRef(isFocused); liveFocus.current = isFocused;
  const [bookmarksError,setBookmarksError] = useState('');
  const [reservationsError,setReservationsError] = useState('');
  const [localSessionError,setLocalSessionError] = useState('');
  const chargingStop = useHomeChargingStop(libraryOwner, isFocused, demo.session,
    loadedOwner === libraryOwner ? activeSession : null,
    (source, id) => router.push(source === 'ocpi' ? { pathname: '/demoCheckout', params: { id } }
      : { pathname: '/summary', params: { sessionId: id } }));
  const completedCheckout = useRef(new Set<string>());
  useEffect(() => {
    if (!libraryOwner || !isFocused || AppState.currentState !== 'active') return;
    const source = demo.session?.status === 'completed' ? 'ocpi' : activeSession?.status === 'completed' ? 'local' : null;
    const id = source === 'ocpi' ? demo.session?.id : source === 'local' ? String(activeSession.id) : null;
    if (!source || !id) return;
    const key = `${libraryOwner}:${source}:${id}`;
    if (completedCheckout.current.has(key)) return;
    completedCheckout.current.add(key);
    router.push(source === 'ocpi' ? { pathname: '/demoCheckout', params: { id } } : { pathname: '/summary', params: { sessionId: id } });
  }, [libraryOwner, isFocused, demo.session?.id, demo.session?.status, activeSession?.id, activeSession?.status]);
  const confirmStop = (source: 'local' | 'ocpi', id: string) => {
    Alert.alert('Stop charging?', 'End this charging session and continue to checkout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop charging', style: 'destructive', onPress: () => void chargingStop.stop(source, id) },
    ]);
  };
  

  const fetchAll = useCallback(async (isRefresh = false) => {
    const owner = liveOwner.current;
    if (!owner || !liveFocus.current) return;
    const request = ++libraryRequest.current;
    if (dataOwner.current !== owner) {
      dataOwner.current = owner;
      setBookmarks([]); setReservations([]); setActiveSession(null);
    }
    setLoadedOwner(owner);
    setBookmarksError(''); setReservationsError(''); setLocalSessionError('');
    if (isRefresh) setRefreshing(true);
    else setIsLoading(true);

    try {
      const [bookmarksResult, reservationsResult, sessionResult] = await Promise.allSettled([
        apiClient.get(`/bookmarks`),
        apiClient.get(`/reservations`),
        apiClient.get('/charging-sessions/active'),
      ]);
      if (request !== libraryRequest.current || owner !== liveOwner.current) return;
      if (bookmarksResult.status === 'fulfilled' && Array.isArray(bookmarksResult.value.data))
        setBookmarks(bookmarksResult.value.data.filter(item => item && (item.station || item.source === 'ocpi')));
      else setBookmarksError('Could not refresh bookmarks. Pull down to retry.');
      if (reservationsResult.status === 'fulfilled' && Array.isArray(reservationsResult.value.data?.data))
        setReservations(reservationsResult.value.data.data);
      else setReservationsError('Could not refresh local reservations. Pull down to retry.');
      if (sessionResult.status === 'fulfilled' && typeof sessionResult.value.data?.success === 'boolean')
        setActiveSession(sessionResult.value.data.success ? sessionResult.value.data.data ?? null : null);
      else setLocalSessionError('Could not refresh local charging. Pull down to retry.');
    } catch (error) {
      if (request !== libraryRequest.current || owner !== liveOwner.current) return;
      setBookmarksError('Could not refresh bookmarks. Pull down to retry.');
      setReservationsError('Could not refresh local reservations. Pull down to retry.');
      setLocalSessionError('Could not refresh local charging. Pull down to retry.');
    } finally {
      if (request === libraryRequest.current) { setIsLoading(false); setRefreshing(false); }
    }
  }, []);

  useEffect(() => {
    if (!isFocused || !user || !token) { libraryRequest.current++; setIsLoading(false); setRefreshing(false); return; }
    fetchAll();
    return () => { libraryRequest.current++; };
  }, [isFocused, user, token, fetchAll]);

  const onRefresh = () => {
    if (!liveFocus.current || !liveOwner.current) return;
    setDemoRefreshKey(value => value + 1);
    partnerBookings.refresh();
    fetchAll(true);
  };

  useEffect(() => {
    if (!isFocused || !libraryOwner || loadedOwner !== libraryOwner || !activeSession?.id) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const owner = libraryOwner;
    const poll = async () => {
      try {
        const response = await apiClient.get('/charging-sessions/active');
        if (!alive || liveOwner.current !== owner || !liveFocus.current) return;
        if (typeof response.data?.success !== 'boolean') throw Error('Invalid charging status');
        let latest = response.data.success ? response.data.data ?? null : null;
        if (!response.data.success && activeSession?.id) {
          // The background worker may have finished between polls. Reconcile that
          // exact session so the automatic stop can open its bill on Home.
          const finished = await apiClient.get(`/sessions/${activeSession.id}`);
          if (!alive || liveOwner.current !== owner || !liveFocus.current) return;
          if (String(finished.data?.id) !== String(activeSession.id)) throw Error('Unexpected charging session');
          if (finished.data.status === 'completed' && finished.data.payment_status !== 'paid') latest = finished.data;
        }
        setActiveSession(latest);
        setLocalSessionError('');
      } catch {
        if (alive && liveOwner.current === owner) setLocalSessionError('Could not refresh local charging. Pull down to retry.');
      } finally {
        if (alive) timer = setTimeout(poll, 5000);
      }
    };
    timer = setTimeout(poll, 5000);
    return () => { alive = false; clearTimeout(timer); };
  }, [isFocused, libraryOwner, loadedOwner, activeSession?.id]);

  const getSessionDuration = () => {
    if (!activeSession || loadedOwner !== libraryOwner) return "00:00";
    const start = Date.parse(activeSession.start_time);
    const finish = activeSession.end_time ? Date.parse(activeSession.end_time) : apiNow();
    if (!Number.isFinite(start) || !Number.isFinite(finish)) return "00:00";
    const diffMs = Math.max(0, finish - start);
    const diffMins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}m`;
  };

  // Navigation Handlers
  const navigateBookmarked = (bookmark) => {
    const link = BookmarkService.destination(bookmark);
    if (link) router.push(link);
  };

  const navigateReservation = (reservationId) => {
    router.push({ pathname: "../reservation/reservation_detail", params: { reservationId: reservationId } });
  };

  const navigateToHistory = () => {
    router.push({ pathname: "../reservation/reservation_history" });
  };
  
  const navigateToBookmarks = () => {
    router.push({ pathname: "../bookmarks" });
  };

  return {
    // State
    isLoading,
    refreshing,
    bookmarks: loadedOwner === libraryOwner ? bookmarks : [],
    reservations: loadedOwner === libraryOwner ? reservations : [],
    bookmarksError: loadedOwner === libraryOwner ? bookmarksError : '',
    reservationsError: loadedOwner === libraryOwner ? reservationsError : '',
    localSessionError: loadedOwner === libraryOwner ? localSessionError : '',
    partnerReservations: partnerBookings.rows,
    partnerReservationsLoading: partnerBookings.loading,
    partnerReservationsError: partnerBookings.error,
    activeSession: loadedOwner === libraryOwner ? activeSession : null,
    demoSession: demo.session,
    demoSessionLoading: demo.loading,
    demoSessionError: demo.error,
    stopDemoCharging: () => { if (demo.session) confirmStop('ocpi', demo.session.id); },
    resumeDemoCheckout: () => { if (demo.session?.status === 'pending_stop') router.push({ pathname: '/demoCheckout', params: { id: demo.session.id } }); },
    stopLocalCharging: () => { if (activeSession) confirmStop('local', String(activeSession.id)); },
    stoppingSource: chargingStop.stopping,
    stopChargingError: chargingStop.error,
    navigateChargingHistory: () => router.push('/session_history'),
    chargingDashboard,
    
    // Actions
    onRefresh,
    getSessionDuration,
    navigateBookmarked,
    navigateReservation,
    navigateToHistory,
    navigateToBookmarks,
    navigatePartnerReservations: () => router.push('/partnerReservations'),
    navigatePartnerReservation: (bookingId: string) => router.push({ pathname: '/partnerReservations', params: { bookingId } }),
  };
};
