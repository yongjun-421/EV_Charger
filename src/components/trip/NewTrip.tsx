import React, { useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, SafeAreaView, Alert, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import TextField from '~/components/TextField';
import { useNewTripViewModel } from '~/viewModels/NewTripViewModel';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import tripRecommendation from '~/api/tripRecommendation';

const NewTrip = () => {
  const {
    waypoints,
    sliderValue,
    vehicle,
    targetSOC,
    setTargetSOC,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleWaypointChange,
    setSliderValue,
    handleVehicleChange,
  } = useNewTripViewModel();

  const [loading, setLoading] = useState(false);
  // --- 1. HELPER: Convert Address String to Coordinates ---
  const getCoordinates = async (address) => {
    try {
      // 1. Request permission
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Allow location access to find charging stations.');
        return null;
      }

      const geocodedLocation = await Location.geocodeAsync(address);

      if (geocodedLocation.length > 0) {
        const { latitude, longitude } = geocodedLocation[0];

        const reverseGeocoded = await Location.reverseGeocodeAsync({
          latitude,
          longitude
        });

        return {
          latitude,
          longitude
        };
      }

      return null;
    } catch (error) {
      console.error("Geocoding error:", error);
      return null;
    }
  };

  // --- 2. MAIN LOGIC: Prepare Data & Call API ---
  const handlePlanTrip = async () => {
    if (waypoints.length < 2) {
      Alert.alert("Error", "Please add a Start and End location.");
      return;
    }

    const startText = waypoints[0].name;
    const endText = waypoints[waypoints.length - 1].name;

    if (!startText || !endText) {
      Alert.alert("Error", "Please fill in the location names.");
      return;
    }

    setLoading(true);

    try {
      const [startCoords, endCoords] = await Promise.all([
        getCoordinates(startText),
        getCoordinates(endText)
      ]);

      if (!startCoords || !endCoords) {
        setLoading(false);
        Alert.alert("Error", "Could not find coordinates for these locations.");
        return;
      }

      const batteryNum = parseFloat(vehicle.battery) || 60;

      const payload = {
        start_lat: startCoords.latitude,
        start_lng: startCoords.longitude,
        end_lat: endCoords.latitude,
        end_lng: endCoords.longitude,
        current_soc: Math.round(sliderValue),
        target_soc: Math.round(targetSOC),
        battery_capacity_kwh: 60, // based on vehicle
        preferred_speed: "any"
      };

      const response = await tripRecommendation.post('', payload);

      if (response.status === 200) {
        const apiData = response.data;
        router.push({
          pathname: "maproute",
          params: {
            apiData: JSON.stringify(apiData),
            startBattery: Math.round(sliderValue),
            endBattery: Math.round(targetSOC),
          }
        });
      }

    } catch (error) {
      console.error("API Error:", error);
      const errorMessage = error.response?.detail || "Could not connect to server.";
      Alert.alert("Trip Planning Failed", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const renderWaypoint = ({ item }) => (
    <View className="flex-row items-center mb-4">
      <MaterialIcons
        name='location-on'
        size={34}
        className="mr-2 mb-4"
        color={item.id === 1 ? '#81C784' : '#F44336'}
      />
      <TextField
        onInput={(text) => handleWaypointChange(text, item.id)}
        placeholder={item.placeholder}
        value={item.name}
        className="flex-1 h-12"
      />
      {waypoints.length > 2 && item.id !== 1 && (
        <TouchableOpacity onPress={() => handleRemoveWaypoint(item.id)} className="ml-2 p-1">
          <MaterialIcons name='remove-circle-outline' size={28} color="red" className='mb-4' />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1">
      <View className="p-4 flex-1">
        <View>
          <FlatList
            data={waypoints}
            renderItem={renderWaypoint}
            keyExtractor={(item) => item.id.toString()}
            // ListFooterComponent={
            //   <TouchableOpacity
            //     className='flex-col items-center justify-center mb-4'
            //     onPress={handleAddWaypoint}
            //   >
            //     <MaterialIcons name='add-circle' size={34} className="" />
            //     <Text className="text-base">Add Waypoint</Text>
            //   </TouchableOpacity>
            // }
            keyboardShouldPersistTaps="handled"
          />
        </View>

        <View>
          <View className="flex-row items-center justify-between mb-2">
            <Text className='text-xl font-semibold'>Vehicle Model</Text>
            <TouchableOpacity onPress={handleVehicleChange}>
              <Text className='text-xl text-[#81C784]'>Change</Text>
            </TouchableOpacity>
          </View>
          <View className='border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-xl'>
            <View className='flex-row justify-between mb-2'>
              <View className='flex-col'>
                <Text className='font-bold'>{vehicle.model}</Text>
                <Text className='text-xs'>{vehicle.battery}</Text>
              </View>
              <View className='flex-col items-end'>
                <Text className='text-[#777777]'>Charging State</Text>
                <Text className='text-[#4CAF50] text-4xl font-semibold'>{sliderValue.toFixed(0)}%</Text>
              </View>
            </View>
            <Slider
              style={{ width: '100%', height: 40 }}
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={sliderValue}
              onValueChange={setSliderValue}
              minimumTrackTintColor="#81C784"
              maximumTrackTintColor="#D9D9D9"
              thumbTintColor="#FFFFFF"
            />
          </View>
        </View>
        <Text className='text-xl font-semibold  mb-2'>Target Charging %</Text>
        <View className='border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-xl'>
          <Text className='text-[#4CAF50] text-4xl font-semibold text-center'>{targetSOC.toFixed(0)}%</Text>
          <Slider
            style={{ width: '100%', height: 40 }}
            minimumValue={0}
            maximumValue={100}
            step={1}
            value={targetSOC}
            onValueChange={setTargetSOC}
            minimumTrackTintColor="#81C784"
            maximumTrackTintColor="#D9D9D9"
            thumbTintColor="#FFFFFF"
          />
        </View>
        {/* Updated Button logic to show loading state */}
        <TouchableOpacity
          onPress={handlePlanTrip}
          disabled={loading}
          className={`py-4 rounded-xl items-center justify-center ${loading ? 'bg-gray-400' : 'bg-[#81C784]'}`}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-bold text-lg">Plan trip</Text>
          )}
        </TouchableOpacity>

      </View>
    </SafeAreaView>
  );
};

export default NewTrip;