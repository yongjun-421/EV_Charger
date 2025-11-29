import { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import polyline from '@mapbox/polyline';
import apiClient from '~/api/client';
import { showNavigationOptions } from '~/services/navigationService';

export const useRouteViewModel = () => {
  const router = useRouter();
  const params = useLocalSearchParams();

  // State
  const [routeData, setRouteData] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);

  // --- Helpers ---
  const getRefinedName = async (latitude, longitude) => {
    try {
      const reverseGeocoded = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (reverseGeocoded.length > 0) {
        const details = reverseGeocoded[0];
        return details.name || details.street || "Unknown Location";
      }
      return "Unknown Location";
    } catch (e) {
      console.log("Geocoding error", e);
      return "Location";
    }
  };

  // --- Initialization ---
  useEffect(() => {
    const processRoute = async () => {
      if (!params.apiData) {
        setLoading(false);
        return;
      }

      try {
        const data = JSON.parse(params.apiData);
        const trip = data.trip;
        if (!trip) throw new Error("No trip data found");

        // 1. Build Waypoints
        const waypointsList = [];

        // Origin
        if (trip.origin) {
          waypointsList.push({
            name: await getRefinedName(trip.origin.lat, trip.origin.lng),
            latitude: trip.origin.lat,
            longitude: trip.origin.lng,
            station_id: null,
          });
        }

        // Charger
        if (trip.charger_stop) {
          waypointsList.push({
            name: trip.charger_stop.name || "Charging Station",
            latitude: trip.charger_stop.lat,
            longitude: trip.charger_stop.lng,
            station_id: trip.charger_stop.id || null,
          });
        }

        // Destination
        if (trip.destination) {
          waypointsList.push({
            name: await getRefinedName(trip.destination.lat, trip.destination.lng),
            latitude: trip.destination.lat,
            longitude: trip.destination.lng,
            station_id: null,
          });
        }

        // 2. Decode Polyline
        let coordinates = [];
        if (trip.polyline) {
          const points = polyline.decode(trip.polyline);
          coordinates = points.map(p => ({ latitude: p[0], longitude: p[1] }));
        }

        // 3. Set Data
        setRouteData({
          path: coordinates,
          waypoints: waypointsList,
          origin: { latitude: trip.origin.lat, longitude: trip.origin.lng },
          destination: { latitude: trip.destination.lat, longitude: trip.destination.lng },
          charger: trip.charger_stop
            ? { latitude: trip.charger_stop.lat, longitude: trip.charger_stop.lng }
            : null,
          stationName: trip.charger_stop?.name || "Direct Route",
          driveTime: Math.round(trip.total_duration_min || 0),
          cost_est: trip.charger_stop?.cost_est || 0,
          kwh_est: trip.charger_stop?.kwh_est || 0,
          total_distance: trip.total_distance_km || 0,
          driving_time: trip.total_duration_min || 0,
        });

      } catch (err) {
        console.error("Error parsing route data:", err);
        setRouteData(null);
      } finally {
        setLoading(false);
      }
    };

    processRoute();
  }, [params.apiData]);

  // --- Actions ---

  const handleSaveTrip = async () => {
    if (!routeData) return;

    try {
      // Step A: Save Trip
      const tripPayload = {
        member_id: 1, // Replace with dynamic auth ID if available
        vehicles_id: 1,
        start_battery_percent: params.startBattery || 50,
        end_battery_percent: params.endBattery,
        estimated_cost: routeData.cost_est,
        total_distance: routeData.total_distance,
        driving_time: routeData.driving_time
      };

      const response = await apiClient.post('/trips', tripPayload);

      if (response.status === 200 || response.status === 201) {
        const newTripId = response.data.data.id;

        // Step B: Save Waypoints
        if (routeData.waypoints?.length > 0) {
          await Promise.all(
            routeData.waypoints.map((point, index) => 
              apiClient.post('/trips/waypoints', {
                trip_id: newTripId,
                station_id: point.station_id, // Fixed: use correct property from build step
                sequence_order: index + 1,
                name: point.name,
                latitude: point.latitude,
                longitude: point.longitude
              })
            )
          );
        }

        setIsSaved(true);
        setModalVisible(true);
      }
    } catch (e) {
      const errorMessage = e.response?.data?.message || "Could not complete reservation.";
      Alert.alert("Error", errorMessage);
      console.log(errorMessage);
    }
  };

  const handleStartNavigation = () => {
    if (routeData) {
      showNavigationOptions(routeData.destination, routeData.origin, routeData.charger);
    }
  };

  const closeModal = () => setModalVisible(false);
  const goBack = () => router.back();

  return {
    routeData,
    loading,
    isSaved,
    modalVisible,
    closeModal,
    handleSaveTrip,
    handleStartNavigation,
    goBack,
  };
};