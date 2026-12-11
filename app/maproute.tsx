import React, { useRef, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Dimensions, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import MapView, { Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import PopUpModal from '~/components/Modal/PopUpModal';
import { useRouteViewModel } from '~/viewModels/DisplayRouteViewModel';
import { useInAppNavigation } from '~/viewModels/useInAppNavigation';
import { NavigationTurnBanner, NavigationArrivalBar } from '~/components/NavigationDriveControls';
import NavigationUserMarker from '~/components/NavigationUserMarker';
import ChargerMapMarker from '~/components/ChargerMapMarker';
import TripEstimateSummary from '~/components/trip/TripEstimateSummary';

const { height } = Dimensions.get('window');

export default function RouteScreen() {
  const mapRef = useRef(null);
  const insets = useSafeAreaInsets();
  const [guidanceHeight, setGuidanceHeight] = useState(160);
  const [arrivalBarHeight, setArrivalBarHeight] = useState(116);
  
  // Use the ViewModel
  const {
    routeData,
    loading,
    isSaved,
    saving,
    modalVisible,
    closeModal,
    handleSaveTrip,
    goBack,
  } = useRouteViewModel();
  const navigationRoute = useMemo(() => routeData ? { ...routeData, chargerArrivalRadiusMetres: 100,
    arrivalRadiusMetres: routeData.destinationCharger ? 100 : 40 } : null, [routeData]);
  const navigation = useInAppNavigation(navigationRoute, mapRef);
  const driving = navigation.active && !navigation.arrived && !navigation.atCharger;
  const initialRegion = useMemo(() => routeData ? {
    ...routeData.origin, latitudeDelta: routeData.arrivalOnly ? 0.003 : 0.05, longitudeDelta: routeData.arrivalOnly ? 0.003 : 0.05,
  } : undefined, [routeData?.origin]);
  const displayPath = navigation.active ? navigation.remainingPath ?? routeData?.path : routeData?.path;

  useEffect(() => {
    if (navigation.visible && !navigation.active && routeData?.path?.length >= 2 && mapRef.current) {
      const timer = setTimeout(() => {
        mapRef.current?.fitToCoordinates(routeData.path, {
          edgePadding: { top: 100, right: 50, bottom: 350, left: 50 },
          animated: true,
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [routeData, navigation.active, navigation.visible]);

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
      {navigation.visible && <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        userInterfaceStyle="light"
        mapPadding={navigation.active ? { top: Math.round(insets.top + (driving ? 24 + guidanceHeight : 72)),
          right: 24, left: 24, bottom: driving ? Math.round(insets.bottom + arrivalBarHeight + 24) : Math.round(height * 0.55) } : undefined}
        showsUserLocation={false}
        showsMyLocationButton={false}
        onMapReady={navigation.onMapReady}
        style={StyleSheet.absoluteFillObject}
        initialRegion={initialRegion}
      >
        {!navigation.active && <ChargerMapMarker coordinate={routeData.origin} title="Starting point" />}

        {routeData.charger && (
          <ChargerMapMarker coordinate={routeData.charger} title={routeData.stationName} />
        )}

        <ChargerMapMarker coordinate={routeData.destination} title="Destination" />
        {navigation.fix && <NavigationUserMarker coordinate={navigation.fix} heading={navigation.heading}
          active={navigation.active} offRoute={navigation.offRoute} path={displayPath ?? []} />}

        {displayPath && displayPath.length >= 2 && <Polyline
          coordinates={displayPath}
          strokeColor="#4285F4"
          strokeWidth={navigation.active ? 7 : 5}
        />}
      </MapView>}

      {/* BACK BUTTON */}
      {!driving && <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 12, left: 16, zIndex: 20, elevation: 10 }}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back to trip planner"
          onPress={() => { navigation.stop(); goBack(); }}
          hitSlop={12}
          className="w-12 h-12 bg-white rounded-full items-center justify-center shadow-lg"
        >
          <MaterialIcons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
      </View>}
      <View style={{ position: 'absolute', top: insets.top + (driving ? guidanceHeight + 28 : 12), right: 16, zIndex: 20, elevation: 10 }}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Recenter on your GPS position"
          disabled={navigation.locating} onPress={navigation.recenter} hitSlop={12}
          className="w-12 h-12 bg-white rounded-full items-center justify-center shadow-lg">
          {navigation.locating ? <ActivityIndicator color="#374151" />
            : <MaterialIcons name="my-location" size={24} color="#374151" />}
        </TouchableOpacity>
      </View>

      {driving && <>
        <View accessibilityLabel="Current route directions"
          onLayout={event => setGuidanceHeight(Math.round(event.nativeEvent.layout.height))}
          style={{ position: 'absolute', top: insets.top + 12, left: 12, right: 12, zIndex: 15, elevation: 5 }}>
          <NavigationTurnBanner navigation={navigation} />
        </View>
        <View accessibilityLabel="Navigation arrival information"
          onLayout={event => setArrivalBarHeight(Math.round(event.nativeEvent.layout.height))}
          style={{ position: 'absolute', bottom: insets.bottom + 12, left: 12, right: 12, zIndex: 20, elevation: 8 }}>
          <NavigationArrivalBar navigation={navigation} onStop={navigation.stop}
            onRetry={() => { if (navigation.error) void navigation.recenter(); else void navigation.retryRoute(); }} />
        </View>
      </>}

      {/* BOTTOM CARD UI */}
      {!driving && <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl pb-8">
        <View className="items-center pt-3">
          <View className="w-12 h-1.5 bg-gray-300 rounded-full" />
        </View>

        <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 }}>

          {navigation.active ? <>
            <Text className="text-xl font-bold text-gray-800 mb-2">
              {navigation.arrived ? 'Destination reached' : navigation.atCharger ? 'Charging stop reached'
                : routeData.charger && !navigation.passedCharger ? `Navigate to ${routeData.stationName}` : 'Navigate to destination'}
            </Text>
            <Text className="text-gray-600 mb-3">
              {navigation.atCharger ? 'Open a nearby charger to choose a connector and start charging. Return here after charging to continue your trip.'
                : navigation.arrived ? 'You have arrived. Continue to charging to choose a nearby charger.' : 'Follow the blue route inside the app.'}
            </Text>
            {navigation.loading && <Text className="text-gray-600 mb-2">Getting your GPS position…</Text>}
            {!!navigation.error && <Text className="text-amber-800 mb-2">{navigation.error}</Text>}
            {navigation.rerouting && <Text accessibilityLiveRegion="polite" className="text-gray-600 mb-2">Finding a new route…</Text>}
            {navigation.offRoute && !navigation.rerouting && !navigation.rerouteError && <Text className="text-amber-800 mb-2">{navigation.wrongWay ? 'Heading the wrong way. Updating directions automatically.' : 'Away from the route. Updating directions automatically.'}</Text>}
            {!!navigation.rerouteNotice && !navigation.offRoute && <Text accessibilityLiveRegion="polite" className="text-green-800 mb-2">{navigation.rerouteNotice}</Text>}
            {navigation.offRoute && !navigation.rerouting && <View className="mb-3">
              {!!navigation.rerouteError && <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-2">{navigation.rerouteError}</Text>}
              <TouchableOpacity accessibilityRole="button" disabled={navigation.rerouting} onPress={navigation.retryRoute} className="rounded-xl border border-gray-300 p-3 items-center">
                <Text>{navigation.rerouteError ? 'Retry route' : 'Update route now'}</Text>
              </TouchableOpacity>
            </View>}
            {navigation.remaining !== null && !navigation.arrived && <Text className="text-gray-600 mb-3">
              Approx. distance to {routeData.charger && !navigation.passedCharger ? 'charging stop' : 'destination'}: {(navigation.remaining / 1000).toFixed(1)} km
            </Text>}
            {(navigation.atCharger || navigation.arrived) && <TouchableOpacity accessibilityRole="button"
              disabled={!navigation.canContinueCharging}
              onPress={async () => {
                const point = await navigation.confirmChargingArrival();
                if (!point) return;
                const charger = navigation.atCharger ? routeData.chargingStopReference : routeData.destinationCharger;
                const plannedConnector = charger && routeData.chargingEstimate?.stops?.find(stop =>
                  stop.source === charger.source && String(stop.location_id) === String(charger.id))?.connector_id;
                const chargingParams = {
                  ...(routeData.initialSoc != null ? { initialSoc: String(routeData.initialSoc) } : {}),
                  ...(routeData.targetSoc != null ? { targetSoc: String(routeData.targetSoc) } : {}),
                  ...(routeData.chargingVehicleId ? { vehicleId: String(routeData.chargingVehicleId) } : {}),
                  ...(plannedConnector ? { connectorId: String(plannedConnector) } : {}),
                };
                if (charger?.source === 'local') {
                  router.push({ pathname: '/station', params: { stationId: charger.id, ...chargingParams } });
                  return;
                }
                router.push({ pathname: '/arrivalChargers', params: { latitude: String(point.latitude), longitude: String(point.longitude),
                  ...chargingParams,
                  ...(charger ? { chargerSource: charger.source, chargerId: charger.id } : {}),
                } });
              }} className="bg-[#25632B] rounded-xl p-4 items-center mb-3">
              <Text className="text-white font-bold">{navigation.locating ? 'Checking location…' : 'Continue to charging'}</Text>
            </TouchableOpacity>}
            {navigation.atCharger && <TouchableOpacity accessibilityRole="button" disabled={navigation.locating} onPress={navigation.continueAfterCharging}
              className="bg-[#25632B] rounded-xl p-4 items-center mb-3">
              <Text className="text-white font-bold">Continue after charging</Text>
            </TouchableOpacity>}
            <TouchableOpacity accessibilityRole="button" onPress={navigation.stop} className="rounded-xl border border-gray-300 p-4 items-center">
              <Text className="font-semibold">{navigation.arrived ? 'Back to route preview' : 'Stop navigation'}</Text>
            </TouchableOpacity>
          </> : <>
          <Text className="text-xl font-bold text-gray-800 mb-1" numberOfLines={1}>
            {routeData.stationName}
          </Text>
          <Text className="text-xs text-gray-500 mb-4">{routeData.arrivalOnly ? 'This charger is at your current location. Check your arrival to continue to charging.'
            : routeData.charger ? 'Recommended charging stop' : routeData.destinationCharger ? 'Charging at your destination' : 'Direct driving route'}</Text>

          {!routeData.chargingEstimate && routeData.charger && typeof routeData.kwh_est === 'number' && Number.isFinite(routeData.kwh_est) &&
            <Text className="text-gray-600 text-xs mb-2">Estimated energy to add: {routeData.kwh_est.toFixed(2)} kWh</Text>}
          {routeData.chargingEstimate && <TripEstimateSummary driveMinutes={routeData.driving_time} estimate={routeData.chargingEstimate} />}
          {!routeData.arrivalOnly && <Text className="text-gray-600 text-xs mb-2">{routeData.total_distance.toFixed(1)} km
            {routeData.arrival_soc !== null ? ` · Estimated arrival battery ${routeData.arrival_soc.toFixed(1)}%` : ''}
          </Text>}
          {routeData.warnings.map((warning, index) => <Text key={index} className="text-gray-600 text-xs mb-1">{warning}</Text>)}
          {!routeData.arrivalOnly && <Text className="text-gray-500 text-xs mb-3">{routeData.routingProvider === 'OSRM' ? 'Road routing © OpenStreetMap contributors · OSRM' : 'Google Maps'}</Text>}
          {!!navigation.error && <Text className="text-amber-800 mb-3">{navigation.error}</Text>}
          {/* ACTION BUTTONS */}
          <View className="flex-row gap-4">
            {!routeData.arrivalOnly && <TouchableOpacity
              onPress={handleSaveTrip}
              disabled={isSaved || saving}
              className={`flex-1 flex-row items-center justify-center py-4 rounded-xl border-2 ${isSaved ? 'bg-gray-100 border-gray-100' : 'bg-white border-[#81C784]'}`}
            >
              <MaterialIcons name={isSaved ? "bookmark" : "bookmark-border"} size={22} color={isSaved ? "#9CA3AF" : "#81C784"} />
              <Text className={`font-bold ml-2 ${isSaved ? 'text-gray-500' : 'text-[#81C784]'}`}>
                {isSaved ? "Saved" : saving ? "Saving…" : "Save Trip"}
              </Text>
            </TouchableOpacity>}

            <TouchableOpacity 
              onPress={navigation.start}
              disabled={navigation.locating}
              className="flex-1 flex-row items-center justify-center bg-[#4CAF50] py-4 rounded-xl shadow-md border-2 border-[#4CAF50]"
            >
              <FontAwesome5 name="location-arrow" size={18} color="white" />
              <Text className="text-white font-bold ml-2 text-lg">{routeData.arrivalOnly ? 'Check arrival' : 'Start'}</Text>
            </TouchableOpacity>
          </View>
          </>}
        </ScrollView>
      </View>}

      {/* MODAL FIX */}
      <PopUpModal
        showModal={modalVisible}
        closeModal={closeModal}
        action={closeModal}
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
