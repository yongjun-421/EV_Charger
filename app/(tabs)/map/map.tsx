import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity, Linking, Platform, Dimensions, Alert, ActionSheetIOS, Keyboard } from 'react-native';
import MapView, { Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import TextField from '~/components/TextField';
import { GestureHandlerRootView, Pressable } from 'react-native-gesture-handler';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Tabs, router, useLocalSearchParams } from 'expo-router';
import LocalMapDetails from '~/components/LocalMapDetails';
import MapProviderDetails from '~/components/MapProviderDetails';
import { getRoamingStations, filterRoamingStations, roamingError, type RoamingStation } from '~/services/RoamingService';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { useInAppNavigation } from '~/viewModels/useInAppNavigation';
import { useMapDirections } from '~/viewModels/useMapDirections';
import { useAuth } from '~/context/AuthContext';
import { NavigationTurnBanner, NavigationArrivalBar } from '~/components/NavigationDriveControls';
import NavigationUserMarker from '~/components/NavigationUserMarker';
import ChargerMapMarker from '~/components/ChargerMapMarker';
import MapNavigationActions, { MAP_NAVIGATION_CLEARANCE } from '~/components/MapNavigationActions';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RoutePoint } from '~/models/RouteProgress';
import { chargerReference } from '~/models/ChargerReference';
const { height } = Dimensions.get('window');

const DEFAULT_LOCATION = {
  latitude: 3.1390,
  longitude: 101.6869,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function Map() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const mapRef = useRef(null);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [locationData, setLocationData] = useState<(Location.LocationObjectCoords & { timestamp: number }) | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [followUser, setFollowUser] = useState(true);
  const [guidanceHeight, setGuidanceHeight] = useState(160);
  const [arrivalBarHeight, setArrivalBarHeight] = useState(116);
  const latestMapPoint = useRef<RoutePoint | null>(null);
  const previewOrigin = useRef<{ key: string; point: RoutePoint | null }>({ key: '', point: null });

  const [selectedStation, setSelectedStation] = useState(null);
  const [partnerStations, setPartnerStations] = useState<RoamingStation[]>([]);
  const [selectedPartner, setSelectedPartner] = useState<RoamingStation | null>(null);
  const [partnerWarning, setPartnerWarning] = useState('');
  const mounted = useRef(true);
  const bottomSheetRef = useRef(null);
  
  const [searchText, setSearchText] = useState('');
  const params = useLocalSearchParams();

  // Filters
  const availabilityFilter = params.availability === 'true';
  const powerOutputFilter = parseInt(params.power_output ?? '100', 10);
  const connectorTypeFilter = params.connectorType ?? 'All';
  const visiblePartners = filterRoamingStations(partnerStations, {
    available: availabilityFilter, maxPower: powerOutputFilter,
    connector: String(connectorTypeFilter), minRating: 0,
  });

  const loadPartners = async () => {
    try {
      const result = await getRoamingStations();
      if (!mounted.current) return;
      setPartnerStations(result.data);
      setPartnerWarning(result.warnings.join(' '));
      setSelectedPartner(previous => previous ? result.data.find(s => s.id === previous.id) ?? null : null);
    } catch (reason) {
      if (mounted.current) {
        setPartnerWarning(roamingError(reason));
        setPartnerStations(previous => previous.map(s => ({ ...s, stale: true, warning: 'Connection failed. Saved information may be out of date.' })));
      }
    }
  };
  useEffect(() => {
    mounted.current = true;
    void loadPartners();
    return () => { mounted.current = false; };
  }, []);

  // Navigation Params
  const lat = parseFloat(params.stationLatitude);
  const lng = parseFloat(params.stationLongitude);
  const isNavigating = !isNaN(lat) && !isNaN(lng);
  const destination = isNavigating ? { latitude: lat, longitude: lng } : null;
  const destinationCharger = chargerReference({ source: params.chargerSource, id: params.chargerId });
  // Capture a current origin for each destination. Continuous GPS must not
  // replace the route on every fix and reset active navigation.
  const previewKey = `${lat}:${lng}:${token}:${destinationCharger?.source}:${destinationCharger?.id}`;
  if (previewOrigin.current.key !== previewKey || (!previewOrigin.current.point && locationData)) {
    previewOrigin.current = { key: previewKey, point: latestMapPoint.current || locationData };
  }
  const preview = useMapDirections(previewOrigin.current.point, destination, token);
  const directionPath = preview.directions?.path ?? [];
  const navigationRoute = useMemo(() => destination && preview.directions
    ? { ...preview.directions, destination, charger: null, arrivalRadiusMetres: destinationCharger ? 100 : 40 } : null,
    [preview.directions, lat, lng, destinationCharger?.source, destinationCharger?.id]);
  const navigation = useInAppNavigation(navigationRoute, mapRef, locationData, !isLoading, followUser && !isNavigating);
  const snapPoints = useMemo(() => ['40%', '85%'], []);
  const showTopGuidance = navigation.active && !navigation.arrived;
  latestMapPoint.current = navigation.fix || locationData;
  const canStartNavigation = !!navigationRoute;
  const routeBottomPadding = insets.bottom + MAP_NAVIGATION_CLEARANCE;

  useEffect(() => {
    if (navigation.visible && !isNavigating) { Keyboard.dismiss(); setFollowUser(true); }
  }, [navigation.visible, isNavigating]);

  useEffect(() => {
    if (!preview.directions || navigation.active || !navigation.visible) return;
    const timer = setTimeout(() => mapRef.current?.fitToCoordinates(preview.directions.path, {
      edgePadding: { top: 100, right: 50, bottom: height * 0.45, left: 50 }, animated: true,
    }), 500);
    return () => clearTimeout(timer);
  }, [preview.directions, navigation.active, navigation.visible]);

  useEffect(() => {
    let alive = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const getLocation = async () => {
      try {
        let permission = await Location.getForegroundPermissionsAsync();
        if (!alive) return;
        if (!permission.granted && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
        if (!alive || !permission.granted) return;
        const location = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }),
          new Promise<Location.LocationObject>((_, reject) => { timeout = setTimeout(() => reject(Error('Initial GPS timed out')), 15000); }),
        ]);
        if (alive && Number.isFinite(location.coords.latitude) && Math.abs(location.coords.latitude) <= 90
          && Number.isFinite(location.coords.longitude) && Math.abs(location.coords.longitude) <= 180
          && location.coords.accuracy != null && Number.isFinite(location.coords.accuracy) && location.coords.accuracy >= 0 && location.coords.accuracy <= 100
          && Number.isFinite(location.timestamp) && Date.now() - location.timestamp <= 15000 && location.timestamp <= Date.now() + 5000) setLocationData({ ...location.coords, timestamp: location.timestamp });
      } catch (error) {
        console.error("Error fetching location: ", error);
      } finally {
        clearTimeout(timeout);
        if (alive) setIsLoading(false);
      }
    };
    getLocation();
    return () => { alive = false; clearTimeout(timeout); };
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
        console.log(queryParams.toString());
        const response = await apiClient.get(`/stations?${queryParams.toString()}`);
        setStations(response.data);
      } catch (e) {
        console.error("Failed to fetch stations:", e);
        setError('Could not load local chargers. Check your connection.');
      } finally {
        setLoading(false);
      }
    };
    fetchStations();
  }, [availabilityFilter, powerOutputFilter, connectorTypeFilter]);

  useEffect(() => {
    if (isNavigating && navigation.visible) {
      if (showTopGuidance) bottomSheetRef.current?.close();
      else bottomSheetRef.current?.snapToIndex(0);
    }
  }, [isNavigating, navigation.visible, navigation.active, navigation.arrived, lat, lng]);

  const handleMarkerPress = (station) => {
    if (showTopGuidance) return;
    setSelectedPartner(null);
    setSelectedStation(station);
    bottomSheetRef.current?.snapToIndex(0);
  };

  const handlePartnerPress = (station: RoamingStation) => {
    if (showTopGuidance) return;
    setSelectedStation(null);
    setSelectedPartner(station);
    bottomSheetRef.current?.snapToIndex(0);
  };

  const navigateToStationInApp = (id) => {
    bottomSheetRef.current?.close();
    router.push({ pathname: "/station", params: { stationId: id } });
  }

  const leaveNavigation = () => {
    navigation.stop();
    bottomSheetRef.current?.close();
    router.setParams({ stationLatitude: '', stationLongitude: '', chargerSource: '', chargerId: '' });
    setSelectedStation(null);
    setSelectedPartner(null);
  };

  const mapRegion = useMemo(() => locationData ? {
    latitude: locationData.latitude,
    longitude: locationData.longitude,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  } : DEFAULT_LOCATION, [locationData]);

  if (isLoading && !isNavigating) {
    return (
      <View className='flex-1 justify-center align-middle'>
        <ActivityIndicator size="large" color="#81C784" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView className='flex-1'>
      <Tabs.Screen options={{ tabBarStyle: { display: showTopGuidance ? 'none' : 'flex' } }} />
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
            <View style={styles.partnerControls}>
              <TouchableOpacity accessibilityRole="button" style={styles.partnerButton}
                onPress={() => {
                  if (!visiblePartners.length) {
                    Alert.alert('Partner chargers', partnerWarning || 'No partner chargers match the current filters.');
                    return;
                  }
                  mapRef.current?.fitToCoordinates(visiblePartners.map(s => ({ latitude: s.latitude, longitude: s.longitude })), {
                    edgePadding: { top: 170, right: 60, bottom: 180, left: 60 }, animated: true,
                  });
                  setFollowUser(false);
                }}>
                <MaterialIcons name="ev-station" size={20} color="#25632B" />
                <Text style={styles.partnerButtonText}>Show partner chargers ({visiblePartners.length})</Text>
              </TouchableOpacity>
              {!!(navigation.error || partnerWarning || error) && <View style={styles.mapWarning}>
                <Text style={{ color: '#8A4B00' }}>{navigation.error || partnerWarning || error}</Text>
                {!!partnerWarning && <TouchableOpacity accessibilityRole="button" onPress={() => void loadPartners()}>
                  <Text style={styles.partnerButtonText}>Retry partner connection</Text>
                </TouchableOpacity>}
              </View>}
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

        {navigation.visible && <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          initialRegion={mapRegion}
          userInterfaceStyle="light"
          mapPadding={navigation.active ? { top: Math.round(insets.top + (showTopGuidance ? 24 + guidanceHeight : 72)), right: 24,
            bottom: showTopGuidance ? Math.round(insets.bottom + arrivalBarHeight + 24) : Math.round(height * 0.4), left: 24 } : undefined}
          showsUserLocation={false}
          moveOnMarkerPress={false}
          showsMyLocationButton={false}
          onMapReady={navigation.onMapReady}
          onPanDrag={() => setFollowUser(false)}
        >
          {/* User Location Marker*/}
          {(navigation.fix || locationData) && (
             <NavigationUserMarker
                coordinate={navigation.fix || locationData}
                heading={navigation.heading} active={navigation.active} offRoute={navigation.offRoute}
                path={navigation.remainingPath ?? directionPath}
             />
          )}

          {stations.map(station => (
            <ChargerMapMarker
              key={`local:${station.id}`}
              coordinate={{ latitude: parseFloat(station.latitude), longitude: parseFloat(station.longitude) }}
              title={station.name} userLocation={navigation.fix || locationData}
              onPress={() => handleMarkerPress(station)}/>
          ))}

          {visiblePartners.map(station => <ChargerMapMarker key={`partner:${station.id}`}
            coordinate={{ latitude: station.latitude, longitude: station.longitude }}
            partner userLocation={navigation.fix || locationData} title={station.name} description={`${station.operator}${station.is_simulated ? ' · Simulated' : ''}`}
            onPress={() => handlePartnerPress(station)} />)}

          {/* Route Line */}
          {destination && !navigation.active && directionPath.length >= 2 &&
            <Polyline coordinates={directionPath} strokeWidth={5} strokeColor="#4285F4" />}
          {navigation.active && (navigation.remainingPath ?? directionPath).length >= 2 &&
            <Polyline coordinates={navigation.remainingPath ?? directionPath} strokeWidth={7} strokeColor="#4285F4" />}
        </MapView>}

        {navigation.visible && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Recenter on my current location"
          disabled={navigation.locating} onPress={() => { setFollowUser(true); void navigation.recenter(); }}
          style={{ position: 'absolute', right: 16, ...(isNavigating ? { top: insets.top + (showTopGuidance ? guidanceHeight + 28 : 12) } : { bottom: insets.bottom + 160 }), zIndex: 20, elevation: 5,
            borderRadius: 28, width: 52, height: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: 'white' }}>
          {navigation.locating ? <ActivityIndicator color="#25632B" /> : <MaterialIcons name="my-location" size={26} color={followUser ? '#25632B' : '#606C62'} />}
        </TouchableOpacity>}

        {isNavigating && !showTopGuidance && (
          <View style={{ position: 'absolute', zIndex: 20, elevation: 10, top: insets.top + 12, left: 16 }}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back to charging map"
              hitSlop={12} onPress={leaveNavigation} className="bg-white p-3 rounded-full shadow-md items-center justify-center">
              <MaterialIcons name="arrow-back" size={24} color="black" />
            </TouchableOpacity>
          </View>
        )}

        {isNavigating && showTopGuidance && <View
          accessibilityLabel="Current route directions"
          onLayout={event => setGuidanceHeight(Math.round(event.nativeEvent.layout.height))}
          style={{ position: 'absolute', top: insets.top + 12, left: 12, right: 12, zIndex: 15, elevation: 5 }}>
          <NavigationTurnBanner navigation={navigation} />
        </View>}

        {isNavigating && showTopGuidance && <View
          accessibilityLabel="Navigation arrival information"
          onLayout={event => setArrivalBarHeight(Math.round(event.nativeEvent.layout.height))}
          style={{ position: 'absolute', bottom: insets.bottom + 12, left: 12, right: 12, zIndex: 20, elevation: 8 }}>
          <NavigationArrivalBar navigation={navigation} onStop={navigation.stop}
            onRetry={() => { if (navigation.error) void navigation.recenter(); else void navigation.retryRoute(); }} />
        </View>}

        {/* Bottom Sheet */}
        <BottomSheet
          ref={bottomSheetRef}
          index={isNavigating && !showTopGuidance ? 0 : -1}
          animateOnMount={false}
          snapPoints={snapPoints}
          enableDynamicSizing={false}
          enablePanDownToClose={!isNavigating}
          enableOverDrag={!isNavigating}
            onClose={() => setSelectedPartner(null)}
          backgroundStyle={{ borderRadius: 24, shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, elevation: 5 }}
        >
          <BottomSheetScrollView key={isNavigating ? `route:${lat}:${lng}` : 'charger-details'}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: isNavigating ? routeBottomPadding : 110 }}>
            
            {isNavigating ? (
              <View>
                 <Text className="text-xl font-bold text-center mb-1">{navigation.arrived ? 'Destination reached' : navigation.active ? 'Navigating to charging station'
                   : canStartNavigation ? 'Route ready' : preview.error || navigation.error ? 'Directions unavailable' : 'Preparing your route'}</Text>
                 <Text className="text-gray-500 text-center mb-4">{navigation.arrived
                   ? destinationCharger ? 'You have arrived. Continue to your selected charger to choose a connector and start charging.'
                     : 'You have arrived. Choose a nearby charger to select a connector and start charging.'
                   : navigation.active || canStartNavigation ? 'Follow the route inside the app.' : 'Getting your location and road directions…'}</Text>
                 {!navigation.arrived && <View style={{ marginBottom: 16 }}>
                   <MapNavigationActions active={navigation.active} busy={navigation.locating} canStart={canStartNavigation}
                     preparing={!canStartNavigation && !preview.error && !navigation.error}
                     onStart={() => { void navigation.start(); }} onStop={navigation.stop} />
                 </View>}
                 {!!navigation.error && <Text className="text-amber-800 mb-3">{navigation.error}</Text>}
                 {navigation.loading && <Text className="text-gray-600 mb-3">Getting your GPS position…</Text>}
                 {navigation.rerouting && <Text accessibilityLiveRegion="polite" className="text-gray-600 mb-3">Finding a new route…</Text>}
                 {navigation.offRoute && !navigation.rerouting && !navigation.rerouteError && <Text className="text-amber-800 mb-3">{navigation.wrongWay ? 'Heading the wrong way. Updating directions automatically.' : 'Away from the route. Updating directions automatically.'}</Text>}
                 {!!navigation.rerouteNotice && !navigation.offRoute && <Text accessibilityLiveRegion="polite" className="text-green-800 mb-3">{navigation.rerouteNotice}</Text>}
                 {navigation.offRoute && !navigation.rerouting && <View className="mb-3">
                   {!!navigation.rerouteError && <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-2">{navigation.rerouteError}</Text>}
                   <TouchableOpacity accessibilityRole="button" disabled={navigation.rerouting} onPress={navigation.retryRoute} className="rounded-xl border border-gray-300 p-3 items-center">
                     <Text>{navigation.rerouteError ? 'Retry route' : 'Update route now'}</Text>
                   </TouchableOpacity>
                 </View>}
                 {!navigationRoute && <Text className="text-amber-800 mb-3">{preview.error || (preview.loading ? 'Loading road directions…' : 'Waiting for your location and route directions.')}</Text>}
                 {!!preview.error && <TouchableOpacity accessibilityRole="button" onPress={preview.retry} className="rounded-xl border border-gray-300 p-3 mb-3 items-center"><Text>Retry directions</Text></TouchableOpacity>}
                 {navigation.active && navigation.arrived && <TouchableOpacity accessibilityRole="button" disabled={!navigation.canContinueCharging}
                   onPress={async () => {
                     const point = await navigation.confirmChargingArrival();
                     if (!point) return;
                     if (destinationCharger?.source === 'local') router.push({ pathname: '/station', params: { stationId: destinationCharger.id } });
                     else router.push({ pathname: '/arrivalChargers', params: { latitude: String(point.latitude), longitude: String(point.longitude),
                       ...(destinationCharger ? { chargerSource: destinationCharger.source, chargerId: destinationCharger.id } : {}) } });
                   }}
                   className="w-full bg-[#25632B] py-4 rounded-xl items-center mb-3">
                   <Text className="font-bold text-white text-lg">{navigation.locating ? 'Checking location…' : 'Continue to charging'}</Text>
                 </TouchableOpacity>}
                 
              </View>
            ) : selectedPartner ? (
              <MapProviderDetails key={selectedPartner.id} mode="reserve" station={selectedPartner} onRefresh={loadPartners} />
            ) : (
              /* Viewing Station Details */
              selectedStation && (
                <LocalMapDetails key={selectedStation.id} showBookmark
                  onOpenDetails={() => navigateToStationInApp(selectedStation.id)}
                  station={selectedStation} 
                />
              )
            )}
            
          </BottomSheetScrollView>
        </BottomSheet>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  partnerControls: { position: 'absolute', top: 90, left: 16, right: 16, zIndex: 10, alignItems: 'flex-start', gap: 6 },
  partnerButton: { backgroundColor: 'white', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', gap: 6, alignItems: 'center', elevation: 3 },
  partnerButtonText: { color: '#25632B', fontWeight: '600' },
  mapWarning: { backgroundColor: '#FFF6DD', padding: 8, borderRadius: 8, gap: 6 },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  map: {
    width: '100%',
    height: '100%',
  },
});
