import React, { useCallback } from 'react';
import { View, Text, TouchableOpacity, FlatList, SafeAreaView, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import TextField from '~/components/TextField';
import PopUpModal from '../Modal/PopUpModal';
import { useNewTripViewModel } from '~/viewModels/NewTripViewModel';

const NewTrip = () => {
  const {
    waypoints,
    sliderValue,
    targetSOC,
    vehicle,
    loading,
    modalVisible,
    errorText,
    modalHeader,
    isLoading,
    setSliderValue,
    setTargetSOC,
    handleWaypointChange,
    handleRemoveWaypoint,
    handleVehicleChange,
    onPlanTripPress,
    closeModal,
  } = useNewTripViewModel();

  const renderWaypoint = useCallback(({ item }) => (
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
  ), [waypoints.length, handleWaypointChange, handleRemoveWaypoint]); 
  // Dependency array ensures it only updates when necessary
  if(isLoading){
    return (
      <View className="flex-1 justify-center items-center">
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text className="mt-2 text-gray-500">Loading vehicle data...</Text>
      </View>
    );
  }
  return (
    <SafeAreaView className="flex-1">
      <View className="p-4 flex-1">
        
        {/* WAYPOINTS LIST */}
        <View>
          <FlatList
            data={waypoints}
            renderItem={renderWaypoint}
            keyExtractor={(item) => item.id.toString()}
            keyboardShouldPersistTaps="handled"
            // Optional: Add logic here to Add Waypoint if needed in UI
          />
        </View>

        {/* VEHICLE & CHARGE SLIDER */}
        
        <View>
          <View className="flex-row items-center justify-between mb-2">
            <Text className='text-xl font-semibold'>Vehicle Model</Text>
            <TouchableOpacity onPress={handleVehicleChange}>
              <Text className='text-xl text-[#81C784]'>Change</Text>
            </TouchableOpacity>
          </View>
          {vehicle ? (
          <View className='border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-xl'>
            <View className='flex-row justify-between mb-2'>
              <View className='flex-col'>
                <Text className='text-lg font-bold'>{vehicle.license_plate}</Text>
                <Text className='text-xs'>{vehicle.model}</Text>
                <Text className='text-xs'>{vehicle.battery} kWh</Text>
              </View>
              <View className='flex-col items-end'>
                <Text className='text-[#777777]'>Charging State</Text>
                <Text className='text-[#4CAF50] text-3xl font-semibold'>{sliderValue.toFixed(0)}%</Text>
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
          ):(
            <View className='border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-xl'>
              <Text className='text-gray-500 text-center py-4'>No vehicle registered. Please register a vehicle to proceed.</Text>
            </View>
          )}
        </View>
  
        {/* TARGET SOC SLIDER */}
        <Text className='text-xl font-semibold mb-2'>Target Charging %</Text>
        <View className='border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-xl'>
          <Text className='text-[#4CAF50] text-3xl font-semibold text-center'>{targetSOC.toFixed(0)}%</Text>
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

        {/* SUBMIT BUTTON */}
        <TouchableOpacity
          onPress={onPlanTripPress}
          disabled={loading}
          className={`py-4 rounded-xl items-center justify-center ${loading ? 'bg-gray-400' : 'bg-[#81C784]'}`}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-bold text-lg">Plan trip</Text>
          )}
        </TouchableOpacity>

        <PopUpModal
          showModal={modalVisible}
          closeModal={closeModal}
          action={closeModal}
          header={modalHeader || "Error"}
          text={errorText}
          buttonText="Close"
          buttonColor="#F44336"
          icon="error-outline"
          color="#F44336"
        />
      </View>
    </SafeAreaView>
  );
};

export default NewTrip;