import { useState, useEffect, useCallback } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '~/context/AuthContext';
import { StationService } from '../services/StationService'; // Import from step 1
import { useLocalBookmark } from './useLocalBookmark';

export const useStationViewModel = () => {
  // 1. Inputs & Context
  const { user, token } = useAuth();
  const params = useLocalSearchParams();
  const stationId = String(Array.isArray(params.stationId) ? params.stationId[0] ?? '' : params.stationId ?? '');
  const isFocused = useIsFocused();
  const bookmark = useLocalBookmark(stationId, user?.id == null ? null : Number(user.id), user && token ? token : null, isFocused);

  // 2. State
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stationData, setStationData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [popupMessage, setPopupMessage] = useState("");

  const isCurrentlyBookmarked = bookmark.id !== null;

  const fetchData = useCallback(async () => {
    if (!stationId || !user || !token) return;
    
    if (!refreshing) setIsLoading(true);
    setError(null);

    try {
      const stationRes = await StationService.getStationDetails(stationId);

      setStationData(stationRes.data);
    } catch (e) {
      console.error("Failed to fetch data:", e);
      setError("Failed to load station data.");
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [stationId, user, token, refreshing]);

  useEffect(() => {
    fetchData();
  }, [fetchData, isFocused]);

  const onRefresh = () => {
    bookmark.refresh();
    setRefreshing(true);
    fetchData(); 
  };

  const handleToggleBookmark = bookmark.toggle;

  const submitReport = (data) => {
    setReportModalVisible(false);
    
    StationService.submitReport(stationId, data.selectedOption, data.description)
      .then((response) => {
        setSuccessModalVisible(true);
      })
      .catch((error) => {
        let msg = "Failed to submit report. Please try again.";
        if (error.response?.data?.message) {
            msg = error.response.data.message;
        } else if (error.message) {
            msg = error.message;
        }
        setPopupMessage(msg);
        setErrorModalVisible(true);
      });
  };

  const navigateToStation = () => {
    if (!stationData) return;
    router.push({
      pathname: "/map/map",
      params: {
        stationLatitude: stationData.latitude,
        stationLongitude: stationData.longitude,
        chargerSource: 'local', chargerId: String(stationData.id),
      }
    });
  };

  const navigateToReservation = () => {
    router.push({ pathname: "/../reservation/reservation", params: { stationId: stationId } });
  };

  const navigateBack = () => {
    router.push({ pathname: "/map/map" });
  };

  const navigateToChat = () => {
    router.push({ pathname: '/live_chat' });
  };

  return {
    state: {
      isLoading,
      error,
      stationData,
      refreshing,
      isCurrentlyBookmarked,
      bookmarkLoading: bookmark.loading,
      bookmarkSaving: bookmark.saving,
      bookmarkError: bookmark.error,
      modals: {
        report: reportModalVisible,
        success: successModalVisible,
        error: errorModalVisible,
        popupMessage
      }
    },
    actions: {
      onRefresh,
      handleToggleBookmark,
      retryBookmark: bookmark.refresh,
      submitReport,
      navigateToStation,
      navigateToReservation,
      navigateBack,
      navigateToChat,
      setReportModalVisible,
      setSuccessModalVisible,
      setErrorModalVisible
    }
  };
};
