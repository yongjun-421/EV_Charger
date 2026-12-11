import { useState, useEffect, useRef } from 'react';
import { router, useLocalSearchParams, usePathname } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '~/context/AuthContext';
import * as Location from 'expo-location';
import apiClient from '~/api/client';
import { recommendationPayload, requireUsableRecommendation } from '../models/TripPlanning';
import { currentTripOrigin } from '../services/TripLocationService';
import type { TripCharger } from '../services/TripChargerService';

export const useNewTripViewModel = () => {
  const params = useLocalSearchParams();
  const pathname = usePathname();
  const focused = useIsFocused();
  const { token } = useAuth();

  const [waypoints, setWaypoints] = useState([
    { id: 1, placeholder: 'Start Location', name: '' },
    { id: 2, placeholder: 'End Location', name: '' },
  ]);
  const [vehicle, setVehicle] = useState<any>(null);
  const [useCurrentLocation, setUseCurrentLocation] = useState(true);
  const [destinationCharger, setDestinationCharger] = useState<TripCharger | null>(null);
  const [chargerPickerVisible, setChargerPickerVisible] = useState(false);
  const [vehicleOwner, setVehicleOwner] = useState<string | null>(null);
  const [vehicleError, setVehicleError] = useState('');
  const planning = useRef(false);
  const planRequest = useRef(0);
  const [sliderValue, setSliderValue] = useState(50);
  const [targetSOC, setTargetSOC] = useState(100);
  const [vehicleOptions, setVehicleOptions] = useState([]);

  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [modalHeader, setModalHeader] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (destinationCharger) setWaypoints(previous => previous.map((item, index) => index === previous.length - 1 ? { ...item, name: '' } : item));
    setDestinationCharger(null);
    setChargerPickerVisible(false);
  }, [token]);

  useEffect(() => {
    let alive = true;
    if (!focused) return;
    setVehicle(null);
    setVehicleOptions([]);
    setVehicleOwner(token);
    setVehicleError('');
    setLoading(false);
    if (!token) {
      setIsLoading(false);
      return;
    }
    const fetchVehicleOptions = async () => {
      setIsLoading(true);
      try {
        const response = await apiClient.get('/vehicles');
        if (!alive) return;
        const rows = response.data.data;
        if (!Array.isArray(rows)) throw new Error('Invalid vehicle list');
        setVehicleOptions(rows);
        let selectedId = null;
        if (typeof params.selectedVehicle === 'string') {
          const selected = JSON.parse(params.selectedVehicle);
          selectedId = (selected.vehicle || selected).id;
        }
        const rawVehicle = selectedId == null
          ? rows.find(v => v.is_default) || rows[0]
          : rows.find(v => String(v.id) === String(selectedId));

        if (rawVehicle) {
          setVehicle({
            id: rawVehicle.id,
            license_plate: rawVehicle.license_plate,
            battery: rawVehicle.model?.battery_capacity,
            model: rawVehicle.model?.name,
            connectorType: rawVehicle.model?.connector_type,
          });
        } else if (selectedId != null) {
          setVehicleError('The selected vehicle is unavailable. Choose another vehicle.');
        }
      } catch (error) {
        if (alive) setVehicleError('Could not load your vehicles. Open My Vehicles and return to try again.');
      } finally {
        if (alive) setIsLoading(false);
      }
    };
    fetchVehicleOptions();
    return () => {
      alive = false;
      planRequest.current++;
      planning.current = false;
    };
  }, [focused, token, params.selectedVehicle]);

  const handleWaypointChange = (text, id) => {
    if (id === 1) setUseCurrentLocation(false);
    if (id === waypoints[waypoints.length - 1]?.id) setDestinationCharger(null);
    setWaypoints((prev) =>
      prev.map((item) => (item.id === id ? { ...item, name: text } : item))
    );
  };

  const handleAddWaypoint = () => {
    setDestinationCharger(null);
    const newId = waypoints.length + 1;
    setWaypoints([...waypoints, { id: newId, placeholder: `Stop ${newId - 1}`, name: '' }]);
  };

  const handleRemoveWaypoint = (id) => {
    if (id === waypoints[waypoints.length - 1]?.id) setDestinationCharger(null);
    setWaypoints(waypoints.filter((item) => item.id !== id));
  };

  const selectDestinationCharger = (charger: TripCharger) => {
    setDestinationCharger(charger);
    setWaypoints(previous => previous.map((item, index) => index === previous.length - 1 ? { ...item, name: charger.name } : item));
    setChargerPickerVisible(false);
  };

  const handleVehicleChange = () => {
    router.push({
      pathname: "myvehicles",
      params: {
        selectionMode: "true",
        returnPath: pathname,
        currentVehicleId: vehicleOwner === token ? vehicle?.id || '' : '',
      }
    });
  };

  const getCoordinates = async (address) => {
    try {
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
    if (planning.current || !focused) return;
    if (waypoints.length < 2) {
      setErrorText("Please add a Start and End location.");
      setModalHeader("Input Error");
      setModalVisible(true);
      return;
    }

    const startText = waypoints[0].name.trim();
    const endText = waypoints[waypoints.length - 1].name.trim();

    if ((!useCurrentLocation && !startText) || !endText) {
      setErrorText("Please fill in the location names.");
      setModalHeader("Input Error");
      setModalVisible(true);
      return;
    }

    if (!token || vehicleOwner !== token || !vehicle || !vehicle.id || isLoading) {
      setErrorText("Please select a vehicle.");
      setModalHeader("Input Error");
      setModalVisible(true);
      return;
    }

    planning.current = true;
    const request = ++planRequest.current;
    setLoading(true);

    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (request !== planRequest.current) return;
      if (!permission.granted) permission = await Location.requestForegroundPermissionsAsync();
      if (request !== planRequest.current) return;
      if (!permission.granted) {
        throw new Error('Allow location access to use your current position and look up trip locations.');
      }
      const [startCoords, endCoords] = await Promise.all([
        useCurrentLocation ? currentTripOrigin() : getCoordinates(startText),
        destinationCharger ? Promise.resolve({ latitude: destinationCharger.latitude, longitude: destinationCharger.longitude }) : getCoordinates(endText)
      ]);
      if (request !== planRequest.current) return;

      if (!startCoords || !endCoords) {
        throw new Error("Could not find coordinates for these locations.");
      }

      const payload = recommendationPayload(startCoords, endCoords, vehicle.battery, sliderValue, targetSOC);

      const response = await apiClient.post('/trips/recommendations', { ...payload, vehicle_id: vehicle.id, use_current_location: useCurrentLocation,
        ...(destinationCharger ? { destination_charger: { source: destinationCharger.source, id: destinationCharger.id } } : {}),
      }, { timeout: 60000 });
      if (request !== planRequest.current) return;

      if (response.status === 200) {
        requireUsableRecommendation(response.data);
        const routeResponse = destinationCharger ? { ...response.data, target_soc: targetSOC, trip: { ...response.data.trip,
          destination: { ...response.data.trip.destination, name: destinationCharger.name,
            charger: { source: destinationCharger.source, id: destinationCharger.id } },
        } } : { ...response.data, target_soc: targetSOC };
        router.push({
          pathname: "maproute",
          params: {
            apiData: JSON.stringify(routeResponse),
            startBattery: Math.round(sliderValue),
            endBattery: response.data.trip.arrival_soc,
            vehicleId: vehicle.id
          }
        });
      }
    } catch (error) {
      if (request !== planRequest.current) return;
      const validationErrors = error.response?.data?.errors;
      const validationMessage = validationErrors && Object.values(validationErrors).flat().find(value => typeof value === 'string');
      const errorMessage = error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK'
        ? 'The trip-planning service is not responding. Please try again later. Your trip has not been saved.'
        : validationMessage || error.response?.data?.message || error.message || 'Could not plan this trip.';

      setErrorText(errorMessage);
      setModalHeader("Trip Planning Failed");
      setModalVisible(true);
    } finally {
      if (request === planRequest.current) {
        planning.current = false;
        setLoading(false);
      }
    }
  };

  const closeModal = () => {
    setModalVisible(false);
    setErrorText('');
  };

  return {
    token,
    destinationCharger,
    chargerPickerVisible,
    setChargerPickerVisible,
    selectDestinationCharger,
    waypoints,
    useCurrentLocation,
    setUseCurrentLocation,
    sliderValue,
    targetSOC,
    vehicle: vehicleOwner === token ? vehicle : null,
    vehicleError,
    loading,
    modalVisible,
    errorText,
    modalHeader,
    vehicleOptions,
    canPlanTrip: !loading && !isLoading,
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
