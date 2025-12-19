import { useState, useEffect, useCallback } from 'react';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';

export const useHomeViewModel = () => {
  const { user, token } = useAuth();
  const isFocused = useIsFocused();
  
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  const [bookmarks, setBookmarks] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  
  const [dashboard, setDashboard] = useState({
    total_energy_consumed: 0,
    total_cost: 0,
    total_charging_time: 0,
    total_co2_saved: 0
  });

  const fetchAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setIsLoading(true);

    try {
      const [bookmarksRes, reservationsRes, dashboardRes] = await Promise.all([
        apiClient.get(`/bookmarks`),
        apiClient.get(`/reservations`),
        apiClient.get(`/sessions/dashboard`),
      ]);

      const sessionRes = await apiClient.get('/charging-sessions/active');

      setBookmarks(bookmarksRes.data);
      setReservations(reservationsRes.data.data);
      setDashboard(dashboardRes.data.data);

      if (sessionRes.data.success && sessionRes.data.data) {
        setActiveSession(sessionRes.data.data);
      } else {
        setActiveSession(null);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      setActiveSession(null);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!user || !token) return;
    fetchAll();
  }, [isFocused, user, token, fetchAll]);

  const onRefresh = () => {
    fetchAll(true);
  };

  const getSessionDuration = () => {
    if (!activeSession) return "00:00";
    const start = new Date(activeSession.start_time);
    const now = new Date();
    const diffMs = now - start;
    const diffMins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}m`;
  };

  // Navigation Handlers
  const navigateBookmarked = (stationId) => {
    router.push({ pathname: "/station", params: { stationId: stationId } });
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

  const navigateSession = () => {
    router.push({ pathname: "/ongoingSession" });
  };

  return {
    // State
    isLoading,
    refreshing,
    bookmarks,
    reservations,
    activeSession,
    dashboard,
    
    // Actions
    onRefresh,
    getSessionDuration,
    navigateBookmarked,
    navigateReservation,
    navigateToHistory,
    navigateToBookmarks,
    navigateSession
  };
};