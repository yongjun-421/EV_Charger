import React, { useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, SafeAreaView, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import TextField from '~/components/TextField';
import PopUpModal from '../Modal/PopUpModal';
import { useNewTripViewModel } from '~/viewModels/NewTripViewModel';
import TripChargerPicker from './TripChargerPicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const NewTrip = () => {
  const insets = useSafeAreaInsets();
  const {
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
    vehicle,
    vehicleError,
    loading,
    modalVisible,
    errorText,
    modalHeader,
    isLoading,
    canPlanTrip,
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
      {item.id === 1 && useCurrentLocation ? (
        <View className="flex-1 mb-4 rounded-xl border border-gray-300 bg-[#f5f5f5] px-3 py-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-800">Current location</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose another starting location"
              disabled={loading} onPress={() => setUseCurrentLocation(false)} className="p-2">
              <Text className="text-green-700">Change</Text>
            </TouchableOpacity>
          </View>
          <Text className="text-xs text-gray-600">Uses your GPS position when you plan the trip.</Text>
        </View>
      ) : <View className="flex-1">
        <TextField
        onInput={(text) => handleWaypointChange(text, item.id)}
        placeholder={item.placeholder}
        value={item.name}
        className="h-12"
      />
        {item.id === 1 && <TouchableOpacity accessibilityRole="button" disabled={loading}
          onPress={() => setUseCurrentLocation(true)} className="pb-3">
          <Text className="text-green-700">Use my current location</Text>
        </TouchableOpacity>}
        {item.id === waypoints[waypoints.length - 1]?.id && item.id !== 1 && <>
          <TouchableOpacity accessibilityRole="button" disabled={loading || !token}
            onPress={() => setChargerPickerVisible(true)} className="flex-row items-center pb-3">
            <MaterialIcons name="add-location-alt" size={20} color="#25632B" />
            <Text className="text-green-700 ml-2">{destinationCharger ? 'Change charger on map' : 'Choose charger on map'}</Text>
          </TouchableOpacity>
          {!!destinationCharger && <Text className="text-xs text-gray-600 pb-2">
            {destinationCharger.operator}{destinationCharger.simulated ? ' · Simulated charger' : ''} · Exact map location selected
          </Text>}
        </>}
      </View>}

      {waypoints.length > 2 && item.id !== 1 && (
        <TouchableOpacity onPress={() => handleRemoveWaypoint(item.id)} className="ml-2 p-1">
          <MaterialIcons name='remove-circle-outline' size={28} color="red" className='mb-4' />
        </TouchableOpacity>
      )}
    </View>
  ), [waypoints, handleWaypointChange, handleRemoveWaypoint, useCurrentLocation, setUseCurrentLocation, loading, token, destinationCharger]);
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
      {/* Clear the absolute bottom bar and its raised QR button at the end of the scroll. */}
      <ScrollView style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 140 + insets.bottom }}
        scrollIndicatorInsets={{ bottom: 110 + insets.bottom }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        
        {/* WAYPOINTS LIST */}
        <View>
          {!!vehicleError && <Text className="text-amber-800 mb-3">{vehicleError}</Text>}
          {waypoints.map(item => <React.Fragment key={item.id}>{renderWaypoint({ item })}</React.Fragment>)}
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
                <Text className='text-xs'>Charger type: {vehicle.connectorType || 'Not supplied'}</Text>
              </View>
              <View className='flex-col items-end'>
                <Text className='text-[#777777]'>Current battery level</Text>
                <Text className='text-[#4CAF50] text-3xl font-semibold'>{sliderValue.toFixed(0)}%</Text>
              </View>
            </View>
            <Slider
              style={{ width: '100%', height: 40 }}
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={sliderValue}
              accessibilityLabel="Current vehicle battery level"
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
        <Text className='text-xl font-semibold mb-2'>Charge battery to</Text>
        <Text className="text-gray-600 text-xs mb-2">Set your target battery level after charging. Choose a charger as your destination to estimate charging there. Other routes include charging when a stop is needed.</Text>
        <View className='border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-xl'>
          <Text className='text-[#4CAF50] text-3xl font-semibold text-center'>{targetSOC.toFixed(0)}%</Text>
          <Slider
            style={{ width: '100%', height: 40 }}
            minimumValue={0}
            maximumValue={100}
            step={1}
            value={targetSOC}
            accessibilityLabel="Target battery level after charging"
            onValueChange={setTargetSOC}
            minimumTrackTintColor="#81C784"
            maximumTrackTintColor="#D9D9D9"
            thumbTintColor="#FFFFFF"
          />
        </View>

        {/* SUBMIT BUTTON */}
        <TouchableOpacity
          onPress={onPlanTripPress}
          disabled={!canPlanTrip}
          className={`py-4 rounded-xl items-center justify-center ${!canPlanTrip ? 'bg-gray-400' : 'bg-[#81C784]'}`}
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
      </ScrollView>
      {chargerPickerVisible && <TripChargerPicker token={token} onClose={() => setChargerPickerVisible(false)} onSelect={selectDestinationCharger} />}
    </SafeAreaView>
  );
};

export default NewTrip;
