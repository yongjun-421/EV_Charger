import { useState, useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import polyline from '@mapbox/polyline';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';
import { parseGuidance } from '../models/NavigationGuidance';
import { chargerReference } from '../models/ChargerReference';
import { batteryPercent, chargingVehicleId } from '../models/ChargingStart';

export const useRouteViewModel = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const apiData = Array.isArray(params.apiData) ? params.apiData[0] : params.apiData;
  const vehicleId = Array.isArray(params.vehicleId) ? params.vehicleId[0] : params.vehicleId;
  const startBattery = Array.isArray(params.startBattery) ? params.startBattery[0] : params.startBattery;
  const endBattery = Array.isArray(params.endBattery) ? params.endBattery[0] : params.endBattery;
  const {user, token} = useAuth();
  // State
  const [routeData, setRouteData] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const saveBusy = useRef(false);
  const routeVersion = useRef(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    let alive = true;
    routeVersion.current++;
    saveBusy.current = false;
    setLoading(true);
    setRouteData(null);
    setIsSaved(false);
    setModalVisible(false);
    setSaving(false);
    const processRoute = async () => {
      if (!apiData) {
        setLoading(false);
        return;
      }

      try {
        const data = JSON.parse(apiData);
        const trip = data.trip;
        if (!trip) throw new Error("No trip data found");

        const waypointsList = [];
        const destinationCharger = chargerReference(trip.destination?.charger);
        const chargingStopReference = chargerReference({ source: trip.charger_stop?.source,
          id: trip.charger_stop?.source === 'local' ? trip.charger_stop.station_id : trip.charger_stop?.location_id });

        // Origin
        if (trip.origin) {
          waypointsList.push({
            name: trip.origin.name || await getRefinedName(trip.origin.lat, trip.origin.lng),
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
            station_id: chargingStopReference?.source === 'local' ? chargingStopReference.id : null,
            ocpi_location_id: chargingStopReference?.source === 'ocpi' ? chargingStopReference.id : null,
          });
        }

        // Destination
        if (trip.destination) {
          waypointsList.push({
            name: trip.destination.name || await getRefinedName(trip.destination.lat, trip.destination.lng),
            latitude: trip.destination.lat,
            longitude: trip.destination.lng,
            station_id: destinationCharger?.source === 'local' ? destinationCharger.id : null,
            ocpi_location_id: destinationCharger?.source === 'ocpi' ? destinationCharger.id : null,
          });
        }

        let coordinates = [];
        if (trip.polyline) {
          const points = polyline.decode(trip.polyline);
          coordinates = points.map(p => ({ latitude: p[0], longitude: p[1] }));
        }

        if (!alive) return;
        setIsSaved(Number.isSafeInteger(data.saved_trip_id) && data.saved_trip_id > 0);
        setRouteData({
          arrivalOnly: data.arrivalOnly === true,
          routingProvider: trip.routing_provider,
          initialSoc: batteryPercent(startBattery) ?? batteryPercent(trip.charging_estimate?.current_soc),
          targetSoc: batteryPercent(trip.charging_estimate?.target_soc) ?? batteryPercent(data.target_soc),
          chargingVehicleId: chargingVehicleId(vehicleId),
          path: coordinates,
          guidance: parseGuidance(trip.guidance, coordinates),
          durationSeconds: Number.isFinite(trip.total_duration_min) ? trip.total_duration_min * 60 : null,
          waypoints: waypointsList,
          origin: { latitude: trip.origin.lat, longitude: trip.origin.lng },
          destination: { latitude: trip.destination.lat, longitude: trip.destination.lng },
          destinationCharger,
          chargingStopReference,
          charger: trip.charger_stop
            ? { latitude: trip.charger_stop.lat, longitude: trip.charger_stop.lng }
            : null,
          stationName: trip.charger_stop?.name || (destinationCharger ? trip.destination.name : null) || "Direct Route",
          driveTime: Math.round(trip.total_duration_min || 0),
          cost_est: trip.charging_estimate ? trip.charging_estimate.cost ?? null : trip.charger_stop ? trip.charger_stop.cost_est ?? null : destinationCharger ? null : 0,
          chargingEstimate: trip.charging_estimate ?? null,
          kwh_est: trip.charger_stop?.kwh_est ?? null,
          driving_energy_kwh: trip.driving_energy_kwh ?? null,
          arrival_soc: trip.arrival_soc ?? null,
          warnings: Array.isArray(trip.warnings) ? trip.warnings : [],
          total_distance: trip.total_distance_km || 0,
          driving_time: trip.total_duration_min || 0,
        });

      } catch (err) {
        if (alive) {
          console.error("Error parsing route data:", err);
          setRouteData(null);
        }
      } finally {
        if (alive) setLoading(false);
      }
    };

    processRoute();
    return () => {
      alive = false;
      routeVersion.current++;
    };
  }, [apiData, vehicleId, startBattery, endBattery, token]);

  // --- Actions ---
  const handleSaveTrip = async () => {
    if (!routeData || routeData.arrivalOnly || !user || !token || isSaved || saveBusy.current) return;
    saveBusy.current = true;
    const version = routeVersion.current;
    setSaving(true);

    try {
      const tripPayload = {
        vehicles_id: vehicleId,
        start_battery_percent: startBattery ?? 50,
        end_battery_percent: endBattery,
        target_battery_percent: routeData.targetSoc ?? null,
        estimated_cost: routeData.cost_est,
        total_distance: routeData.routingProvider === 'Google Routes' ? null : routeData.total_distance,
        driving_time: routeData.routingProvider === 'Google Routes' ? null : routeData.driving_time,
        waypoints: routeData.waypoints.map(point => ({
          station_id: point.station_id, ocpi_location_id: point.ocpi_location_id ?? null, name: point.name,
          latitude: point.latitude, longitude: point.longitude,
        })),
      };

      const response = await apiClient.post('/trips', tripPayload);
      if (version !== routeVersion.current) return;

      if (response.status === 200 || response.status === 201) {
        setIsSaved(true);
        setModalVisible(true);
      }
    } catch (e) {
      if (version !== routeVersion.current) return;
      const errorMessage = e.response?.data?.message || "Could not confirm that the trip was saved. Check Previous Trips before trying again.";
      Alert.alert("Error", errorMessage);
      console.log(errorMessage);
    } finally {
      if (version === routeVersion.current) {
        saveBusy.current = false;
        setSaving(false);
      }
    }
  };

  const closeModal = () => setModalVisible(false);
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/tripPlanner');
  };

  return {
    routeData,
    loading,
    isSaved,
    saving,
    modalVisible,
    closeModal,
    handleSaveTrip,
    goBack,
  };
};
