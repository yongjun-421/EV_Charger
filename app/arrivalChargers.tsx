import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '~/context/AuthContext';
import { arrivalPoint } from '~/services/ArrivalChargingService';
import { useArrivalChargers } from '~/viewModels/useArrivalChargers';
import MapProviderDetails from '~/components/MapProviderDetails';
import { chargerReference } from '~/models/ChargerReference';
import { batteryPercent, chargingVehicleId } from '~/models/ChargingStart';

export default function ArrivalChargers() {
  const params = useLocalSearchParams();
  const point = arrivalPoint(params.latitude, params.longitude);
  const initialSoc = batteryPercent(params.initialSoc);
  const targetSoc = batteryPercent(params.targetSoc);
  const vehicleId = chargingVehicleId(params.vehicleId);
  const { token } = useAuth();
  const vm = useArrivalChargers(point, token, useIsFocused());
  const preferred = chargerReference({ source: params.chargerSource, id: params.chargerId });
  const selectionKey = JSON.stringify([point?.latitude, point?.longitude, preferred?.source, preferred?.id, token]);
  const [selection, setSelection] = useState<{ key: string; id: string } | null>(null);
  const selectedId = selection?.key === selectionKey ? selection.id : null;
  const preferredRow = vm.rows.find(row => row.source === preferred?.source && row.id === preferred?.id);
  const selected = vm.rows.find(row => row.source === 'ocpi'
    && row.id === (selectedId === null ? preferred?.source === 'ocpi' ? preferred.id : null : selectedId));
  const choose = (id: string) => setSelection({ key: selectionKey, id });
  const displayedRows = preferredRow ? [preferredRow, ...vm.rows.filter(row => row !== preferredRow)] : vm.rows;
  const insets = useSafeAreaInsets();
  return <GestureHandlerRootView style={styles.page}>
    <Stack.Screen options={{ title: 'Continue to charging' }} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }}>
      {!token ? <Text>Please sign in to view chargers.</Text> : <>
        {!selected && <>
          <Text style={styles.title}>Choose your charger</Text>
          <Text style={styles.body}>Chargers within 2 km of your arrival location. Your planned charger is shown first when available; other chargers are nearest first.</Text>
        </>}
        {!!vm.error && <Text accessibilityLiveRegion="polite" style={styles.warning}>{vm.error}</Text>}
        {!selected && vm.warnings.map((warning, index) => <Text key={index} style={styles.warning}>{warning}</Text>)}
        {vm.loading && <ActivityIndicator color="#25632B" />}
        {preferred && !preferredRow && !vm.loading && !vm.error && <Text accessibilityLiveRegion="polite" style={styles.warning}>
          Your planned charger could not be found in the current nearby list. Refresh the list or choose another charger.
        </Text>}
        {selected?.source === 'ocpi' ? <>
          <MapProviderDetails key={selected.id} station={selected.station} initialSoc={initialSoc} targetSoc={targetSoc} initialVehicleId={vehicleId}
            initialConnectorId={typeof params.connectorId === 'string' && selected.id === preferred?.id ? params.connectorId : undefined}
            onRefresh={async () => { vm.reload(); }} />
        </> : <>
          <TouchableOpacity accessibilityRole="button" disabled={vm.loading} style={styles.button} onPress={vm.reload}>
            <Text style={styles.buttonText}>{vm.loading ? 'Loading chargers…' : 'Refresh nearby chargers'}</Text>
          </TouchableOpacity>
          {!vm.loading && !vm.error && !vm.rows.length && <Text style={styles.body}>No listed chargers were found within 2 km of this location.</Text>}
          {displayedRows.map(row => <TouchableOpacity key={`${row.source}:${row.id}`} accessibilityRole="button"
            style={styles.card} onPress={() => row.source === 'local'
              ? router.push({ pathname: '/station', params: { stationId: row.id,
                ...(initialSoc != null ? { initialSoc: String(initialSoc) } : {}),
                ...(targetSoc != null ? { targetSoc: String(targetSoc) } : {}),
                ...(vehicleId ? { vehicleId: String(vehicleId) } : {}),
              } }) : choose(row.id)}>
            {row === preferredRow && <Text style={styles.buttonText}>Your planned charger</Text>}
            <Text style={styles.name}>{row.name}</Text>
            <Text style={styles.body}>{row.address}</Text>
            <Text style={styles.body}>{row.distance < 1000 ? `${Math.round(row.distance)} m` : `${(row.distance / 1000).toFixed(1)} km`} away · Straight-line distance</Text>
            {row.source === 'ocpi' && row.station.is_simulated && <Text style={styles.warning}>Simulated provider · No real charging or payment</Text>}
            <Text style={styles.buttonText}>Open charger →</Text>
          </TouchableOpacity>)}
          <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => router.push('/map/map')}>
            <Text style={styles.buttonText}>Browse all chargers on map</Text>
          </TouchableOpacity>
        </>}
      </>}
    </ScrollView>
  </GestureHandlerRootView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'white' }, title: { fontSize: 24, fontWeight: '700', color: '#212121' },
  name: { fontSize: 18, fontWeight: '600', color: '#212121' }, body: { color: '#555', lineHeight: 22 },
  card: { borderWidth: 1, borderColor: '#DDD', borderRadius: 12, padding: 16, gap: 8 },
  button: { backgroundColor: '#E8F5E9', borderRadius: 10, padding: 14, alignItems: 'center' },
  buttonText: { color: '#25632B', fontWeight: '600' },
  warning: { color: '#8A4B00', backgroundColor: '#FFF6DD', padding: 10, borderRadius: 8, lineHeight: 21 },
});
