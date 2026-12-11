import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import MapProviderDetails from '~/components/MapProviderDetails';
import ChargerDetailsPage from '~/components/ChargerDetailsPage';
import BottomNavBar from '~/components/BottomNavBar';
import { parseStations } from '~/services/RoamingService';
import { useAuth } from '~/context/AuthContext';

const tabRoutes = { index: '/(tabs)', 'map/map': '/(tabs)/map/map', qr: '/(tabs)/qr',
  tripPlanner: '/(tabs)/tripPlanner', profile: '/(tabs)/profile' } as const;

export default function PartnerCharger() {
  const params = useLocalSearchParams();
  const stationData = typeof params.station === 'string' ? params.station : '';
  const connectorId = typeof params.connectorId === 'string' ? params.connectorId : '';
  const station = useMemo(() => {
    try { return parseStations({ data: [JSON.parse(stationData)], warnings: [] }).data[0]; }
    catch { return null; }
  }, [stationData]);
  const { token } = useAuth();
  return <View style={{ flex: 1, backgroundColor: 'white' }}>
    <Stack.Screen options={{ headerShown: false }} />
    <ChargerDetailsPage>
      {!token ? <Text>Please sign in to open this charger.</Text> : !station || (connectorId && !/^[0-9a-f]{64}$/.test(connectorId))
        ? <View><Text>This charger information is unavailable. Go back and scan its code again.</Text></View>
        : <MapProviderDetails key={`${token}:${station.id}:${connectorId}`} station={station} initialConnectorId={connectorId}
          fullPage onRefresh={async () => {}} />}
    </ChargerDetailsPage>
    {!!token && <BottomNavBar activeTab="map/map" onNavigate={tab => router.replace(tabRoutes[tab])} />}
  </View>;
}
