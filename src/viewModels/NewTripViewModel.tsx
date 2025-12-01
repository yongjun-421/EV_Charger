import { useState, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router'; 
import * as Location from 'expo-location';
import tripRecommendation from '~/api/tripRecommendation';
import apiClient from '~/api/client';

export const useNewTripViewModel = () => {
  const params = useLocalSearchParams();

  // --- State ---
  const [waypoints, setWaypoints] = useState([
    { id: 1, placeholder: 'Start Location', name: '' },
    { id: 2, placeholder: 'End Location', name: '' },
  ]);
  const [vehicle, setVehicle] = useState(false);
  const [sliderValue, setSliderValue] = useState(50);
  const [targetSOC, setTargetSOC] = useState(100);
  const [vehicleOptions, setVehicleOptions] = useState([]);
  
  // UI State
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [modalHeader, setModalHeader] = useState('');

  // --- 3. NEW: Listener for Returning Vehicle Data ---
  useEffect(() => {
    if (params.selectedVehicle) {
      try {
        const parsed = JSON.parse(params.selectedVehicle);
        
        // We assume the MyVehicle screen sends back the full object in 'parsed.vehicle'
        // or we construct it from the specific fields sent back.
        // Let's ensure the state structure matches what onPlanTripPress expects:
        const rawVehicle = parsed.vehicle || parsed; // Handle both full object or flat return

        setVehicle({
          id: rawVehicle.id,
          license_plate: rawVehicle.license_plate,
          // Handle nested model data safely
          battery: rawVehicle.model?.battery_capacity, 
          model: rawVehicle.model?.name,
        });
      } catch (e) {
        console.error("Error parsing selected vehicle:", e);
      }
    }
  }, [params.selectedVehicle]);

  useEffect(() => {
    const fetchVehicleOptions = async () => {
      // Only fetch default if we haven't selected one manually via params yet
      if (params.selectedVehicle) return; 

      try {
        const response = await apiClient.get('/vehicles');
        setVehicleOptions(response.data.data);

        const defaultVehicle = response.data.data.find(v => v.is_default);
        const rawVehicle = defaultVehicle || response.data.data[0];
        
        if (rawVehicle) {
          setVehicle({
            id: rawVehicle.id,
            license_plate: rawVehicle.license_plate,
            battery: rawVehicle.model.battery_capacity,
            model: rawVehicle.model.name,
          });
        }
      } catch (error) {
        console.error("Error fetching vehicle options:", error);
      }
    };
    fetchVehicleOptions();
  }, []);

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
    router.push({
      pathname: "myvehicles",
      params: { selectionMode: "true" }
    });
  };

  // ... (Geocoding and PlanTrip logic remains the same) ...
  const getCoordinates = async (address) => {
     // ... same as before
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
    // ... same as before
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
      const [startCoords, endCoords] = await Promise.all([
        getCoordinates(startText),
        getCoordinates(endText)
      ]);

      if (!startCoords || !endCoords) {
        throw new Error("Could not find coordinates for these locations.");
      }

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
        router.push({
          pathname: "maproute",
          params: {
            apiData: JSON.stringify(response.data),
            startBattery: Math.round(sliderValue),
            endBattery: Math.round(targetSOC),
            vehicleId: vehicle.id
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
    waypoints,
    sliderValue,
    targetSOC,
    vehicle,
    loading,
    modalVisible,
    errorText,
    modalHeader,
    vehicleOptions,

    setSliderValue,
    setTargetSOC,
    handleWaypointChange,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleVehicleChange,
    onPlanTripPress,
    closeModal
  };
};