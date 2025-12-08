import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity, Linking, Platform, Dimensions, Alert, ActionSheetIOS } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import TextField from '~/components/TextField';
import { GestureHandlerRootView, Pressable } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { router, useLocalSearchParams } from 'expo-router';
import ChargingStation from '~/components/ChargingStation';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import apiClient from '~/api/client';
import MapViewDirections from 'react-native-maps-directions';
import { showNavigationOptions } from '~/services/navigationService';
const { height } = Dimensions.get('window');

const DEFAULT_LOCATION = {
  latitude: 3.1390,
  longitude: 101.6869,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function Map() {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [locationData, setLocationData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedStation, setSelectedStation] = useState(null);
  const bottomSheetRef = useRef(null);
  
  // RESTORED: Snap point to 40% only
  const snapPoints = useMemo(() => ['40%'], []); 

  const [searchText, setSearchText] = useState('');
  const params = useLocalSearchParams();

  // Filters
  const availabilityFilter = params.availability === 'true';
  const powerOutputFilter = parseInt(params.power_output ?? '100', 10);
  const connectorTypeFilter = params.connectorType ?? 'All';
  const starRatingFilter = parseInt(params.starRating ?? '0', 10);

  // Navigation Params
  const lat = parseFloat(params.stationLatitude);
  const lng = parseFloat(params.stationLongitude);
  const isNavigating = !isNaN(lat) && !isNaN(lng);
  const destination = isNavigating ? { latitude: lat, longitude: lng } : null;

  const GOOGLE_MAPS_APIKEY = 'AIzaSyAbwqcta3wHm9brBOX7l2UCI2QOvtgDzc8'; 
  const mapRef = useRef(null);

  useEffect(() => {
    const getLocation = async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setIsLoading(false);
          return;
        }
        let location = await Location.getCurrentPositionAsync({});
        setLocationData(location.coords);
      } catch (error) {
        console.error("Error fetching location: ", error);
      } finally {
        setIsLoading(false);
      }
    };
    getLocation();
  }, []);

  useEffect(() => {
    const fetchStations = async () => {
      setLoading(true);
      setError(null);
      try {
        const queryParams = new URLSearchParams();
        queryParams.append('availability', availabilityFilter);
        queryParams.append('power_output_range', powerOutputFilter);
        if (connectorTypeFilter !== 'All') queryParams.append('connector_type', connectorTypeFilter);
        if (starRatingFilter > 0) queryParams.append('rating', starRatingFilter);
        console.log(queryParams.toString());
        const response = await apiClient.get(`/stations?${queryParams.toString()}`);
        setStations(response.data);
      } catch (e) {
        console.error("Failed to fetch stations:", e);
      } finally {
        setLoading(false);
      }
    };
    fetchStations();
  }, [availabilityFilter, powerOutputFilter, connectorTypeFilter, starRatingFilter]);

  useEffect(() => {
    if (isNavigating && locationData) {
      bottomSheetRef.current?.expand(); // Expand to 40%
    }
  }, [isNavigating, locationData]);

  const handleMarkerPress = (station) => {
    setSelectedStation(station);
    bottomSheetRef.current?.expand();
  };

  const navigateToStationInApp = (id) => {
    bottomSheetRef.current?.close();
    router.push({ pathname: "/station", params: { stationId: id } });
  }

  if (isLoading) {
    return (
      <View className='flex-1 justify-center align-middle'>
        <ActivityIndicator size="large" color="#81C784" />
      </View>
    );
  }

  const mapRegion = locationData ? {
    latitude: locationData.latitude,
    longitude: locationData.longitude,
    latitudeDelta: 0.09,
    longitudeDelta: 0.04,
  } : DEFAULT_LOCATION;

  return (
    <GestureHandlerRootView className='flex-1'>
      <View style={styles.container}>

        {!isNavigating && (
          <>
            <View className='absolute z-10 w-full top-6 px-4'>
              <Pressable onPress={() => router.push({ pathname: "/map/search" })}>
                <View pointerEvents="none">
                  <TextField onInput={setSearchText} searchIcon={true} />
                </View>
              </Pressable>
            </View>
            <View className="absolute z-10 bottom-24 right-0 px-4 mb-4">
              <TouchableOpacity onPress={() => router.push({ pathname: "/map/filter" })}>
                <View className='border border-gray-300 rounded-full w-12 h-12 bg-white justify-center items-center shadow-md'>
                  <MaterialIcons name="filter-alt" size={28} color="#212121" />
                </View>
              </TouchableOpacity>
            </View>
          </>
        )}

        {isNavigating && (
           <View className='absolute z-10 top-6 left-4'>
              <TouchableOpacity onPress={() => router.push({ pathname: "/map/map" })} className="bg-white p-3 rounded-full shadow-md items-center justify-center">
                 <MaterialIcons name="arrow-back" size={24} color="black" />
              </TouchableOpacity>
           </View>
        )}

        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={mapRegion}
          showsUserLocation={true} 
          showsMyLocationButton={false}
        >
          {/* User Location Marker*/}
          {locationData && (
             <Marker
                coordinate={{
                  latitude: locationData.latitude,
                  longitude: locationData.longitude,
                }}
                title="Your Location"
                pinColor="blue"
             />
          )}

          {stations.map(station => (
            <Marker
              key={station.id}
              coordinate={{ latitude: parseFloat(station.latitude), longitude: parseFloat(station.longitude) }}
              title={station.name}
              onPress={() => handleMarkerPress(station)}>
                            <View className="bg-white p-2 rounded-full border border-gray-300 shadow-sm">
                              <FontAwesome5 name="charging-station" size={13} color="#F44336" />
                            </View>
            </Marker>
          ))}

          {/* Route Line */}
          {destination && locationData && (
            <MapViewDirections
              origin={{
                latitude: locationData.latitude,
                longitude: locationData.longitude,
              }}
              destination={destination}
              apikey={GOOGLE_MAPS_APIKEY}
              strokeWidth={5}
              strokeColor="#4285F4"
              optimizeWaypoints={true}
              onReady={result => {
                mapRef.current?.fitToCoordinates(result.coordinates, {
                  edgePadding: {
                    top: 100,
                    right: 50,
                    bottom: height * 0.45, 
                    left: 50,
                  },
                  animated: true,
                });
              }}
            />
          )}
        </MapView>

        {/* Bottom Sheet */}
        <BottomSheet
          ref={bottomSheetRef}
          index={-1}
          snapPoints={snapPoints}
          enablePanDownToClose={true}
          backgroundStyle={{ borderRadius: 24, shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, elevation: 5 }}
        >
          <BottomSheetView className='px-6 pt-2 pb-8 flex-1'>
            
            {isNavigating ? (
              <View className="flex-1 justify-center">
                 <Text className="text-xl font-bold text-center mb-1">Route Ready</Text>
                 <Text className="text-gray-500 text-center mb-6">Estimated arrival time depends on traffic</Text>
                 
                 {/* Single Navigation Button */}
                 <TouchableOpacity 
                   onPress={()=>showNavigationOptions(destination)}
                   className="w-full bg-[#81C784] py-4 rounded-xl items-center justify-center flex-row shadow-lg"
                 >
                    <FontAwesome5 name="location-arrow" size={22} color="white" />
                    <Text className="font-bold ml-2 text-white text-lg">Start Navigation</Text>
                 </TouchableOpacity>
              </View>
            ) : (
              /* Viewing Station Details */
              selectedStation && (
                <ChargingStation 
                  onPress={() => navigateToStationInApp(selectedStation.id)} 
                  station={selectedStation} 
                />
              )
            )}
            
          </BottomSheetView>
        </BottomSheet>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  map: {
    width: '100%',
    height: '100%',
  },
});