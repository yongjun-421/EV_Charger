import React, { useRef, useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, Dimensions, Alert } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import polyline from '@mapbox/polyline';
import { showNavigationOptions } from '~/services/navigationService';
import apiClient from '~/api/client';

const { width, height } = Dimensions.get('window');

export default function RouteScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const mapRef = useRef(null);
  const [isSaved, setIsSaved] = useState(false);

  // --- 1. PARSE DATA & BUILD WAYPOINTS ---
  const routeData = useMemo(() => {
    if (!params.apiData) return null;

    try {
      const data = JSON.parse(params.apiData);
      const trip = data.trip;
      
      // Safety check
      if (!trip) return null;

      // --- A. BUILD WAYPOINTS FOR DB (Start -> Stop -> End) ---
      const waypointsList = [];

      // 1. Start Location
      if (trip.origin) {
        waypointsList.push({
          name: "Origin",
          latitude: trip.origin.lat,
          longitude: trip.origin.lng,
          station_id: null,
        });
      }

      // 2. Charger Stop (If exists)
      if (trip.charger_stop) {
        waypointsList.push({
          name: trip.charger_stop.name || "Charging Station",
          // API returns 'lat'/'lng', DB needs 'latitude'/'longitude'
          latitude: trip.charger_stop.lat, 
          longitude: trip.charger_stop.lng,
          station_id: trip.charger_stop.id || null,
        });
      }

      // 3. Destination
      if (trip.destination) {
        waypointsList.push({
          name: "Destination",
          latitude: trip.destination.lat,
          longitude: trip.destination.lng,
          station_id: null,
        });
      }

      // --- B. MAP COORDINATES ---
      let coordinates = [];
      if (trip.polyline) {
        const points = polyline.decode(trip.polyline);
        coordinates = points.map(point => ({
          latitude: point[0],
          longitude: point[1],
        }));
      }

      // --- C. RETURN CONSOLIDATED DATA OBJECT ---
      return {
        path: coordinates,
        waypoints: waypointsList, 
        
        // Helper objects for Map Markers
        origin: { latitude: trip.origin.lat, longitude: trip.origin.lng },
        destination: { latitude: trip.destination.lat, longitude: trip.destination.lng },
        charger: trip.charger_stop ? { 
          latitude: trip.charger_stop.lat, 
          longitude: trip.charger_stop.lng 
        } : null,

        // UI Data
        stationName: trip.charger_stop ? trip.charger_stop.name : "Direct Route",
        driveTime: Math.round(trip.total_duration_min || 0),
        cost_est: trip.charger_stop?.cost_est || 0,
        kwh_est: trip.charger_stop?.kwh_est || 0, // Ensure this key exists in your API
        total_distance: trip.total_distance_km || 0,
        driving_time: trip.total_duration_min || 0
      };

    } catch (error) {
      console.error("Error parsing route data:", error);
      return null;
    }
  }, [params.apiData]);


  // --- 2. MAP LOGIC ---
  const fitToCoordinates = () => {
    if (routeData?.path && mapRef.current) {
      mapRef.current.fitToCoordinates(routeData.path, {
        edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
        animated: true,
      });
    }
  };

  // --- 3. SAVE LOGIC (Start -> Loop Waypoints) ---
  const saveTrip = async () => {
    try {
      // Step A: Save the Trip
      const tripPayload = {
        member_id: 1, // specific to your auth logic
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

        // Step B: Save all Waypoints using the new Trip ID
        if (routeData.waypoints && routeData.waypoints.length > 0) {
          await saveWaypoints(newTripId, routeData.waypoints);
        }

        setIsSaved(true);
        Alert.alert('Success', 'Trip and waypoints saved!');
      }
    } catch (e) {
      const errorMessage = e.response?.data?.message || "Could not complete reservation.";
      Alert.alert("Error", errorMessage);
      console.log(errorMessage);
    }
  };


  const saveWaypoints = async (tripId, waypoints) => {
    // Parallel execution for speed
    const promises = waypoints.map((point, index) => {
      const payload = {
        trip_id: tripId,
        station_id: null,
        sequence_order: index + 1, // 1, 2, 3
        name: point.name,
        latitude: point.latitude,
        longitude: point.longitude
      };
      console.log(point.latitude, point.longitude)
      return apiClient.post('/trips/waypoints', payload);
    });

    await Promise.all(promises);
  };

  if (!routeData) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <Text className="text-gray-500 mb-4">No route data available.</Text>
        <TouchableOpacity onPress={() => router.back()} className="bg-gray-200 p-3 rounded-lg">
          <Text>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white">

      {/* MAP SECTION */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ width: width, height: height }}
        initialRegion={{
          ...routeData.origin,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        onMapReady={fitToCoordinates}
      >
        {/* Start Marker */}
        <Marker coordinate={routeData.origin} title="Current Location">
          <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
            <FontAwesome5 name="location-arrow" size={13} color="#2196F3" />
          </View>
        </Marker>

        {/* Charger Marker (Conditional) */}
        {routeData.charger && (
          <Marker 
            coordinate={routeData.charger} 
            title={routeData.stationName}
          >
            <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
              <FontAwesome5 name="charging-station" size={13} color="#F44336" />
            </View>
          </Marker>
        )}

        {/* Destination Marker */}
        <Marker coordinate={routeData.destination} title="Destination" />

        {/* The Route Line */}
        <Polyline
          coordinates={routeData.path}
          strokeColor="#4285F4"
          strokeWidth={4}
        />
      </MapView>

      {/* BACK BUTTON */}
      <SafeAreaView className="absolute top-6 left-0 right-0 z-10 px-4">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 bg-white rounded-full items-center justify-center shadow-lg"
        >
          <MaterialIcons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
      </SafeAreaView>

      {/* BOTTOM CARD UI */}
      <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl pb-8">
        <View className="items-center pt-3">
          <View className="w-12 h-1.5 bg-gray-300 rounded-full" />
        </View>

        <View className="px-6 pt-4">

          {/* DYNAMIC HEADER */}
          <Text className="text-xl font-bold text-gray-800 mb-1" numberOfLines={1}>
            {routeData.stationName}
          </Text>
          <Text className="text-xs text-gray-500 mb-4">Recommended Station</Text>

          {/* DYNAMIC STATS */}
          <View className="flex-row justify-between items-end border-b border-gray-100 pb-4 mb-4">
            <View>
              <Text className="text-gray-500 text-sm font-medium">Drive Time</Text>
              <View className="flex-row items-baseline mt-1">
                <Text className="text-3xl font-bold text-gray-800">{routeData.driveTime}</Text>
                <Text className="text-lg font-semibold text-gray-600 ml-1">min</Text>
              </View>
            </View>
            <View>
              <Text className="text-gray-500 text-sm font-medium">Charging Cost</Text>
              <View className="flex-row items-baseline mt-1">
                <Text className="text-lg font-semibold text-gray-600 ml-1">RM</Text>
                <Text className="text-3xl font-bold text-gray-800">{(routeData.cost_est).toFixed(2)}</Text>
              </View>
            </View>
            <View>
              <Text className="text-gray-500 text-sm font-medium">Power Usage</Text>
              <View className="flex-row items-baseline mt-1">
                <Text className="text-3xl font-bold text-gray-800">{(routeData.kwh_est).toFixed(2)}</Text>
                <Text className="text-lg font-semibold text-gray-600 ml-1">kWh</Text>
              </View>
            </View>
          </View>

          {/* ACTION BUTTONS */}
          <View className="flex-row gap-4">
            <TouchableOpacity
              onPress={saveTrip}
              disabled={isSaved}
              className={`flex-1 flex-row items-center justify-center py-4 rounded-xl border-2 ${isSaved ? 'bg-gray-100 border-gray-100' : 'bg-white border-[#81C784]'}`}
            >
              <MaterialIcons name={isSaved ? "bookmark" : "bookmark-border"} size={22} color={isSaved ? "#9CA3AF" : "#81C784"} />
              <Text className={`font-bold ml-2 ${isSaved ? 'text-gray-500' : 'text-[#81C784]'}`}>
                {isSaved ? "Saved" : "Save Trip"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() =>
              showNavigationOptions(routeData.destination, routeData.origin, routeData.charger)
            } className="flex-1 flex-row items-center justify-center bg-[#81C784] py-4 rounded-xl shadow-md border-2 border-[#81C784]">
              <FontAwesome5 name="location-arrow" size={18} color="white" />
              <Text className="text-white font-bold ml-2 text-lg">Start</Text>
            </TouchableOpacity>
          </View>

        </View>
      </View>
    </View>
  );
}