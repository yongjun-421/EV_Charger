import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import TextField from '~/components/TextField';
import { GestureHandlerRootView, Pressable } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import ChargingStation from '~/components/ChargingStation';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
// Define a default location to use when permission is denied.
const DEFAULT_LOCATION = {
  latitude: 3.1390,  // Centered around Kuala Lumpur
  longitude: 101.6869,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

// const chargingStations = [
//   {
//     id: '1',
//     coordinate: { latitude: 3.1585, longitude: 101.7121 },
//     title: "Suria KLCC Charging Station",
//     address: "Suria KLCC, Kuala Lumpur City Centre, 50088 Kuala Lumpur",
//     power: "22kW",
//     connectorType: "Type 2"
//   },
//   {
//     id: '2',
//     coordinate: { latitude: 3.1498, longitude: 101.6932 },
//     title: "Pavilion Kuala Lumpur",
//     address: "168, Bukit Bintang St, Bukit Bintang, 55100 Kuala Lumpur",
//     power: "11kW",
//     connectorType: "Type 2"
//   },
//   {
//     id: '3',
//     coordinate: { latitude: 3.1320, longitude: 101.6839 },
//     title: "Mid Valley Megamall",
//     address: "Lingkaran Syed Putra, Mid Valley City, 59200 Kuala Lumpur",
//     power: "22kW",
//     connectorType: "CCS/SAE"
//   },
//   {
//     id: '4',
//     coordinate: { latitude: 3.203692, longitude: 101.722439 },
//     title: "TAR UMT Kuala Lumpur",
//     address: "Jalan Genting Kelang, Setapak, 53300 Kuala Lumpur",
//     power: "7kW",
//     connectorType: "Type 2"
//   }
// ];


export default function Map() {
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [locationData, setLocationData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [selectedStation, setSelectedStation] = useState(null);
  const [showFilter, setShowFilter] = useState(false);
  const [filteredStations, setFilteredStations] = useState(stations);
  const [sliderValue, setSliderValue] = useState(0)
  const bottomSheetRef = useRef(null);
  const snapPoints = useMemo(() => ['40%'], []);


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
        // console.error("Error fetching location: ", error);
      } finally {
        setIsLoading(false);
      }
    };

    getLocation();
  }, []);

  // useEffect hook to fetch data when the component mounts
  useEffect(() => {
    const fetchStations = async () => {
      try {
        const response = await apiClient.get('/stations');
        setStations(response.data); 
      } catch (e) {
        console.error("Failed to fetch stations:", e);
        setError('Failed to load charging stations. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchStations();
  }, []);

  // NEW useEffect: This hook runs whenever the searchText changes.
  useEffect(() => {
    if (searchText === '') {
      // If the search bar is empty, show all stations
      setFilteredStations(stations);
    } else {
      // Otherwise, filter the stations based on the search text
      const filtered = stations.filter(station =>
        // Check if the station's title or address includes the search text (case-insensitive)
        station.title.toLowerCase().includes(searchText.toLowerCase()) ||
        station.address.toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredStations(filtered);
    }
  }, [searchText]);

  const handleMarkerPress = (station) => {
    setSelectedStation(station);
    bottomSheetRef.current?.expand();
  };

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
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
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
                <ChargingStation onPress={() => router.push({ pathname: "/station" ,params:{stationId:selectedStation.id}})} station={selectedStation} />
                {/* <Text style={styles.bottomSheetTitle}>{selectedStation.title}</Text>
                <Text style={styles.bottomSheetAddress}>{selectedStation.address}</Text>
                <View style={styles.detailsContainer}>
                  <Text>Power: {selectedStation.power}</Text>
                  <Text>Connector: {selectedStation.connectorType}</Text>
                </View> */}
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