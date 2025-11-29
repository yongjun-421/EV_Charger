// ~/viewModels/NewTripViewModel.js
import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import tripRecommendation from '~/api/tripRecommendation';

export const useNewTripViewModel = () => {
  // --- State ---
  const [waypoints, setWaypoints] = useState([
    { id: 1, placeholder: 'Start Location', name: '' },
    { id: 2, placeholder: 'End Location', name: '' },
  ]);
  const [vehicle, setVehicle] = useState({ model: 'Tesla Model 3', battery: '60' }); // Example default
  const [sliderValue, setSliderValue] = useState(50);
  const [targetSOC, setTargetSOC] = useState(20);
  
  // UI State
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [modalHeader, setModalHeader] = useState('');

  // --- Actions ---

  const handleWaypointChange = (text, id) => {
    setWaypoints((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name: text } : item))
    );
  };

  const handleAddWaypoint = () => {
    const newId = waypoints.length + 1;
    setWaypoints([...waypoints, { id: newId, placeholder: `Stop ${newId - 1}`, name: '' }]);
  };

  const handleRemoveWaypoint = (id) => {
    setWaypoints(waypoints.filter((item) => item.id !== id));
  };

  const handleVehicleChange = () => {
    // Navigate to vehicle selection screen or open modal
    console.log("Change vehicle logic here");
  };

  // --- Business Logic (Location & API) ---

  const getCoordinates = async (address) => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Allow location access to find charging stations.');
        return null;
      }
      const geocodedLocation = await Location.geocodeAsync(address);
      if (geocodedLocation.length > 0) {
        return {
          latitude: geocodedLocation[0].latitude,
          longitude: geocodedLocation[0].longitude
        };
      }
      return null;
    } catch (error) {
      console.error("Geocoding error:", error);
      return null;
    }
  };

  const onPlanTripPress = async () => {
    // 1. Validation
    if (waypoints.length < 2) {
      setErrorText("Please add a Start and End location.");
      setModalHeader("Input Error");
      setModalVisible(true);
      return;
    }

    const startText = waypoints[0].name;
    const endText = waypoints[waypoints.length - 1].name;

    if (!startText || !endText) {
      setErrorText("Please fill in the location names.");
      setModalHeader("Input Error");
      setModalVisible(true);
      return;
    }

    setLoading(true);

    try {
      // 2. Geocoding
      const [startCoords, endCoords] = await Promise.all([
        getCoordinates(startText),
        getCoordinates(endText)
      ]);

      if (!startCoords || !endCoords) {
        throw new Error("Could not find coordinates for these locations.");
      }

      // 3. API Call
      const payload = {
        start_lat: startCoords.latitude,
        start_lng: startCoords.longitude,
        end_lat: endCoords.latitude,
        end_lng: endCoords.longitude,
        current_soc: Math.round(sliderValue),
        target_soc: Math.round(targetSOC),
        battery_capacity_kwh: parseFloat(vehicle.battery) || 60,
        preferred_speed: "any"
      };

      const response = await tripRecommendation.post('', payload);

      if (response.status === 200) {
        // 4. Navigation (Success)
        router.push({
          pathname: "maproute",
          params: {
            apiData: JSON.stringify(response.data),
            startBattery: Math.round(sliderValue),
            endBattery: Math.round(targetSOC),
          }
        });
      }
    } catch (error) {
      console.error("API Error:", error);
      const errorMessage = error.message || error.response?.detail || "Could not connect to server.";
      setErrorText(errorMessage);
      setModalHeader("Trip Planning Failed");
      setModalVisible(true);
    } finally {
      setLoading(false);
    }
  };

  const closeModal = () => {
    setModalVisible(false);
    setErrorText('');
  };

  return {
    // State
    waypoints,
    sliderValue,
    targetSOC,
    vehicle,
    loading,
    modalVisible,
    errorText,
    modalHeader,
    // Setters (if needed strictly by UI)
    setSliderValue,
    setTargetSOC,
    // Actions
    handleWaypointChange,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleVehicleChange,
    onPlanTripPress,
    closeModal
  };
};