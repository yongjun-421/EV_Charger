import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import * as Location from 'expo-location';
import { useAuth } from '~/context/AuthContext';
import { StationService } from '../services/StationService'; // Import from step 1

export const useStationViewModel = () => {
  // 1. Inputs & Context
  const { user, token } = useAuth();
  const { stationId } = useLocalSearchParams();
  const isFocused = useIsFocused();

  // 2. State
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stationData, setStationData] = useState(null);
  const [bookmarked, setBookmarked] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [popupMessage, setPopupMessage] = useState("");

  const isCurrentlyBookmarked = bookmarked !== null;

  const fetchData = useCallback(async () => {
    if (!stationId || !user || !token) return;
    
    if (!refreshing) setIsLoading(true);
    setError(null);

    try {
      const [stationRes, bookmarkRes, reviewsRes] = await Promise.all([
        StationService.getStationDetails(stationId),
        StationService.getBookmarkStatus(user.id, stationId),
        StationService.getReviews(stationId)
      ]);

      setStationData(stationRes.data);
      setBookmarked(bookmarkRes.data);
      setReviews(reviewsRes.data);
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
    setRefreshing(true);
    fetchData(); 
  };

  const handleToggleBookmark = async () => {
    try {
      if (isCurrentlyBookmarked) {
        await StationService.removeBookmark(bookmarked.id);
        setBookmarked(null);
      } else {
        const response = await StationService.addBookmark(stationId);
        setBookmarked(response.data);
      }
    } catch (e) {
      console.error("Failed to toggle bookmark:", e);
      Alert.alert("Error", "Failed to update bookmark.");
    }
  };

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

  const navigateToStation = async () => {
    const services = await Location.hasServicesEnabledAsync();
    if (!services) {
      Alert.alert("Enable GPS", "Location services are turned off. Please turn on your GPS.");
      return;
    }
    router.push({
      pathname: "/map/map",
      params: {
        stationLatitude: stationData.latitude,
        stationLongitude: stationData.longitude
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
      reviews,
      refreshing,
      isCurrentlyBookmarked,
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