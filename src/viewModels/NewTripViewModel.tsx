import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams, usePathname } from 'expo-router'; 
import * as Location from 'expo-location';
import tripRecommendation from '~/api/tripRecommendation';
import apiClient from '~/api/client';

export const useNewTripViewModel = () => {
  const params = useLocalSearchParams();
  const pathname = usePathname();

  const [waypoints, setWaypoints] = useState([
    { id: 1, placeholder: 'Start Location', name: '' },
    { id: 2, placeholder: 'End Location', name: '' },
  ]);
  const [vehicle, setVehicle] = useState({});
  const [sliderValue, setSliderValue] = useState(50);
  const [targetSOC, setTargetSOC] = useState(100);
  const [vehicleOptions, setVehicleOptions] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [modalHeader, setModalHeader] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (params.selectedVehicle) {
      try {
        const parsed = JSON.parse(params.selectedVehicle);
        const rawVehicle = parsed.vehicle || parsed; 

        setVehicle({
          id: rawVehicle.id,
          license_plate: rawVehicle.license_plate,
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
      if (params.selectedVehicle) return; 

      setIsLoading(true);
      try {
        const response = await apiClient.get('/vehicles');
        setVehicleOptions(response.data.data);

        const defaultVehicle = response.data.data.find(v => v.is_default);
        const rawVehicle = defaultVehicle || response.data.data[0];
        
        if (rawVehicle) {
          setVehicle({
            id: rawVehicle.id,
            license_plate: rawVehicle.license_plate,
            battery: rawVehicle.model?.battery_capacity,
            model: rawVehicle.model?.name,
          });
        }
      } catch (error) {
        console.error("Error fetching vehicle options:", error);
      } finally {
        setIsLoading(false);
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
      params: { 
        selectionMode: "true",
        returnPath: pathname
      }
    });
  };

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

    if (!vehicle || !vehicle.id) {
        setErrorText("Please select a vehicle.");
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

      // --- FIX START: Sanitize data before sending ---
      
      // 1. Ensure battery is a number (handle string/undefined) and round it if API needs Int
      const rawBattery = parseFloat(vehicle.battery);
      const batteryCapacity = !isNaN(rawBattery) ? Math.round(rawBattery) : 60;

      const payload = {
        // 2. Limit coordinate precision to 6 decimal places (fixes 422 on many backends)
        start_lat: parseFloat(startCoords.latitude.toFixed(6)),
        start_lng: parseFloat(startCoords.longitude.toFixed(6)),
        end_lat: parseFloat(endCoords.latitude.toFixed(6)),
        end_lng: parseFloat(endCoords.longitude.toFixed(6)),
        
        current_soc: Math.round(sliderValue),
        target_soc: Math.round(targetSOC),
        battery_capacity_kwh: batteryCapacity,
        preferred_speed: "any"
      };
      
      console.log("Sending Payload:", JSON.stringify(payload, null, 2));
      // --- FIX END ---

      const response = await tripRecommendation.post('/recommendations', payload);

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
      // --- DEBUGGING FIX: Log the actual server error ---
      if (error.response) {
          console.error("SERVER ERROR DATA:", JSON.stringify(error.response.data, null, 2));
          console.error("SERVER STATUS:", error.response.status);
      } else {
          console.error("API Error:", error);
      }
      
      const errorMessage = error.response?.data?.detail 
        ? "Invalid trip data. Check locations or vehicle." 
        : (error.message || "Could not connect to server.");
        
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
    isLoading,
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