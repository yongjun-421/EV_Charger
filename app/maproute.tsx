import React, { useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, Dimensions } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import PopUpModal from '~/components/Modal/PopUpModal';
import { useRouteViewModel } from '~/viewModels/DisplayRouteViewModel';

const { width, height } = Dimensions.get('window');

export default function RouteScreen() {
  const mapRef = useRef(null);
  
  // Use the ViewModel
  const {
    routeData,
    loading,
    isSaved,
    modalVisible,
    closeModal,
    handleSaveTrip,
    handleStartNavigation,
    goBack,
  } = useRouteViewModel();

  useEffect(() => {
    if (routeData?.path && mapRef.current) {
      setTimeout(() => {
        mapRef.current.fitToCoordinates(routeData.path, {
          edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
          animated: true,
        });
      }, 500);
    }
  }, [routeData]);

  if (loading || !routeData) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        {loading ? (
           <Text className="text-gray-500 mb-4">Loading Route...</Text>
        ) : (
          <>
            <Text className="text-gray-500 mb-4">No route data available.</Text>
            <TouchableOpacity onPress={goBack} className="bg-gray-200 p-3 rounded-lg">
              <Text>Go Back</Text>
            </TouchableOpacity>
          </>
        )}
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
      >
        <Marker coordinate={routeData.origin} title="Origin">
          <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
            <FontAwesome5 name="location-arrow" size={13} color="#2196F3" />
          </View>
        </Marker>

        {routeData.charger && (
          <Marker coordinate={routeData.charger} title={routeData.stationName}>
            <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
              <FontAwesome5 name="charging-station" size={13} color="#F44336" />
            </View>
          </Marker>
        )}

        <Marker coordinate={routeData.destination} title="Destination" />

        <Polyline
          coordinates={routeData.path}
          strokeColor="#4285F4"
          strokeWidth={4}
        />
      </MapView>

      {/* BACK BUTTON */}
      <SafeAreaView className="absolute top-6 left-0 right-0 z-10 px-4 pointer-events-none">
        <TouchableOpacity
          onPress={goBack}
          className="w-10 h-10 bg-white rounded-full items-center justify-center shadow-lg pointer-events-auto"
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
              onPress={handleSaveTrip}
              disabled={isSaved}
              className={`flex-1 flex-row items-center justify-center py-4 rounded-xl border-2 ${isSaved ? 'bg-gray-100 border-gray-100' : 'bg-white border-[#81C784]'}`}
            >
              <MaterialIcons name={isSaved ? "bookmark" : "bookmark-border"} size={22} color={isSaved ? "#9CA3AF" : "#81C784"} />
              <Text className={`font-bold ml-2 ${isSaved ? 'text-gray-500' : 'text-[#81C784]'}`}>
                {isSaved ? "Saved" : "Save Trip"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={handleStartNavigation} 
              className="flex-1 flex-row items-center justify-center bg-[#81C784] py-4 rounded-xl shadow-md border-2 border-[#81C784]"
            >
              <FontAwesome5 name="location-arrow" size={18} color="white" />
              <Text className="text-white font-bold ml-2 text-lg">Start</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* MODAL FIX */}
      <PopUpModal
        showModal={modalVisible}
        closeModal={closeModal}      // Pass function reference
        action={closeModal}          // Fixed: Pass function reference, NOT execution
        header="Trip Saved"
        text="Your trip and waypoints successfully saved."
        buttonText="Close"
        buttonColor="#4CAF50"
        icon="check-circle"
        color="#4CAF50"
      />
    </View>
  );
}