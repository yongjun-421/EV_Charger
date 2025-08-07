import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import SearchBar from '~/components/SearchBar';
// Define a default location to use when permission is denied.
const DEFAULT_LOCATION = {
  latitude: 37.78825,
  longitude: -122.4324,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function App() {
  const [locationData, setLocationData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  useEffect(() => {
    const getLocation = async () => {
      try {
        // 1. Request permission from the user.
        let { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== 'granted') {
          console.log('Permission to access location was denied');
          // If permission is denied, we stop loading and will use the default location.
          setIsLoading(false);
          return;
        }

        // 2. If permission is granted, get the current position.
        console.log('Permission granted, fetching location...');
        let location = await Location.getCurrentPositionAsync({});
        
        // 3. Store the location data in our state.
        setLocationData(location.coords);
        console.log('Location data stored:', location.coords);

      } catch (error) {
        // console.error("Error fetching location: ", error);
      } finally {
        // We are done with the process, whether successful or not.
        setIsLoading(false);
      }
    };

    getLocation();
  }, []); // The empty array ensures this effect runs only once.

  // While we are fetching the location, show a loading indicator.
  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" />
        <Text>Fetching your location...</Text>
      </View>
    );
  }
  
  // Determine the region for the map.
  // If we have user's location, use it. Otherwise, use the default.
  const mapRegion = locationData ? {
      latitude: locationData.latitude,
      longitude: locationData.longitude,
      latitudeDelta: 0.01, // A smaller delta for a more zoomed-in view
      longitudeDelta: 0.01,
    } : DEFAULT_LOCATION;

  return (
    <View className='flex-1' >
      <View className='absolute z-10 w-full top-12 px-4'>
        <SearchBar onSearch={setSearchText}/>
      </View>
      <MapView
        style={styles.map}
        provider={PROVIDER_GOOGLE} // Recommended for better performance on Android
        initialRegion={mapRegion} // Set the initial view of the map
      >
        {/* Only display a Marker if we have the user's location data */}
        {locationData && (
          <Marker
            coordinate={{
              latitude: locationData.latitude,
              longitude: locationData.longitude,
            }}
            title="Your Location"
          />
        )}
      </MapView>
    </View>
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
});