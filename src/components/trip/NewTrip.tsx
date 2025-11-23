import React from 'react';
import { View, Text, TouchableOpacity, FlatList, SafeAreaView, Alert, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import TextField from '~/components/TextField'; 
import { useNewTripViewModel } from '~/viewModels/NewTripViewModel';
import Button from '../Button';
import { router } from 'expo-router';
const NewTrip = () => {
  const {
    waypoints,
    sliderValue,
    vehicle,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleWaypointChange,
    setSliderValue,
    handleVehicleChange,
  } = useNewTripViewModel();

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
      {waypoints.length > 2 && item.id !== 1 &&(
        <TouchableOpacity onPress={() => handleRemoveWaypoint(item.id)} className="ml-2 p-1">
          <MaterialIcons name='remove-circle-outline' size={28} color="red" className='mb-4' />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView className="flex-1">
      <View className="justify-between p-4">
        <View>
          <FlatList
            data={waypoints}
            renderItem={renderWaypoint}
            keyExtractor={(item) => item.id.toString()}
            ListFooterComponent={
              <TouchableOpacity
                className='flex-col items-center justify-center mb-4'
                onPress={handleAddWaypoint}
              >
                <MaterialIcons name='add-circle' size={34} className="" />
                <Text className="text-base">Add Waypoint</Text>
              </TouchableOpacity>
            }
            keyboardShouldPersistTaps="handled"
          />
        </View>

        <View>
          <View className="flex-row items-center justify-between mb-4">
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
        <Pressable onPress={() => { router.push({ pathname: "maproute"});}}>
          <Text>Plan trip</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
};

export default NewTrip;