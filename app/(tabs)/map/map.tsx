import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import TextField from '~/components/TextField';
import { GestureHandlerRootView, Pressable } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { router, useLocalSearchParams } from 'expo-router';
import ChargingStation from '~/components/ChargingStation';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import MapViewDirections from 'react-native-maps-directions';

// Define a default location to use when permission is denied.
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
  const snapPoints = useMemo(() => ['40%'], []);

  const [searchText, setSearchText] = useState('');
  const params = useLocalSearchParams();

  // Parse and provide default values
  const availabilityFilter = params.availability === 'true';
  const powerOutputFilter = parseInt(params.power_output ?? '100', 10);
  const connectorTypeFilter = params.connectorType ?? 'All';
  const starRatingFilter = parseInt(params.starRating ?? '0', 10);

  // For navigation
  const lat = parseFloat(params.stationLatitude);
  const lng = parseFloat(params.stationLongitude);

  const destination = (isNaN(lat) || isNaN(lng)) 
    ? null 
    : { latitude: lat, longitude: lng };


  const GOOGLE_MAPS_APIKEY = 'AIzaSyAbwqcta3wHm9brBOX7l2UCI2QOvtgDzc8';
  const mapRef = useRef(null);

  useEffect(() => {
    const getLocation = async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          console.log('Permission to access location was denied');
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
        // Create a query parameter object to build the request URL
        const queryParams = new URLSearchParams();

        queryParams.append('availability', availabilityFilter);

        queryParams.append('power_output_range', powerOutputFilter);
        
        if (connectorTypeFilter !== 'All') {
          queryParams.append('connector_type', connectorTypeFilter);
        }

        if (starRatingFilter > 0) {
          queryParams.append('rating', starRatingFilter);
        }

        const response = await apiClient.get(`/stations?${queryParams.toString()}`);
        // console.log("API Request URL:", `/stations?${queryParams.toString()}`);
        setStations(response.data);
      } catch (e) {
        console.error("Failed to fetch stations:", e);
        setError('Failed to load charging stations. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchStations();
  }, [availabilityFilter, powerOutputFilter, connectorTypeFilter, starRatingFilter]);

  const handleMarkerPress = (station) => {
    setSelectedStation(station);
    bottomSheetRef.current?.expand();
  };

  const navigateToStation = (id) => {
    bottomSheetRef.current?.close();
    router.push({ pathname: "/station" ,params:{stationId:id}});
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" />
        <Text>Fetching your location...</Text>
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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <View className='absolute z-10 w-full top-12 px-4'>
          <Pressable onPress={() => router.push({ pathname: "/map/search" })}>
            <View pointerEvents="none">
              <TextField onInput={setSearchText} searchIcon={true} className={''} />
            </View>
          </Pressable>
        </View>
        <View className="absolute z-10 bottom-20 right-0 px-4 mb-4">
          <TouchableOpacity onPress={()=> router.push({pathname: "/map/filter"})}>
            <View className='border border-gray-300 rounded-full w-11 h-11 bg-white justify-center items-center'>
              <MaterialIcons name="filter-alt" size={28} color="#212121" />
            </View>
          </TouchableOpacity>
        </View>
        <MapView
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={mapRegion}
        >
          {locationData && (
            <Marker
              coordinate={{
                latitude: locationData.latitude,
                longitude: locationData.longitude,
              }}
              title="Your Location"
              pinColor='blue'
            />
          )}

          {/* MODIFIED: Map over the filteredStations state to display markers */}
          {stations.map(station => (
            <Marker
              key={station.id}
              coordinate={{ latitude: parseFloat(station.latitude), longitude: parseFloat(station.longitude) }}
              title={station.name}
              onPress={() => handleMarkerPress(station)}
            />
          ))}

          {destination &&   
            <MapViewDirections
              origin={{
                latitude: locationData.latitude,
                longitude: locationData.longitude,
              }}
              destination={destination}
              apikey={GOOGLE_MAPS_APIKEY}
              strokeWidth={4}
              strokeColor="hotpink"
              // Auto-zoom map to fit the entire route
              onReady={result => {
                    mapRef.current?.fitToCoordinates(result.coordinates, {
                      edgePadding: {top: 0,right: 50,bottom: 50,left: 50,},
                      animated: true, 
                    });
                
              }}/>
          }
        </MapView>

        <BottomSheet
          ref={bottomSheetRef}
          index={-1}
          snapPoints={snapPoints}
          enablePanDownToClose={true}
          onChange={(index) => {
            if (index === -1) {
              console.log("BottomSheet dismissed");
            }
          }}
          
        >
          <BottomSheetView className='px-4 pt-2'>
            {selectedStation && (
              <>
                <ChargingStation onPress={() => navigateToStation(selectedStation.id)} station={selectedStation} />
              </>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  // bottomSheetTitle: {
  //   fontSize: 22,
  //   fontWeight: 'bold',
  //   marginBottom: 8,
  // },
  // bottomSheetAddress: {
  //   fontSize: 16,
  //   color: '#666',
  //   marginBottom: 16,
  // },
  detailsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  }
});