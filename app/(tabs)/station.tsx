import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import LocalChargingDetails from '~/components/LocalChargingDetails';
import ChargerDetailsPage from '~/components/ChargerDetailsPage';
import { chargerDetailsStyles as styles } from '~/components/ChargerDetailsStyles';
import { useStationViewModel } from '~/viewModels/useStationViewModel';
import { useLocalSearchParams } from 'expo-router';
import { batteryPercent, chargingVehicleId } from '~/models/ChargingStart';

export default function Station() {
  const params = useLocalSearchParams();
  const { state, actions } = useStationViewModel();
  const { stationData, isLoading, error, refreshing, isCurrentlyBookmarked, bookmarkLoading, bookmarkSaving, bookmarkError } = state;

  if (isLoading) return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <ActivityIndicator color="#25632B" /><Text style={styles.body}>Loading station data…</Text>
  </View>;
  if (error) return <View style={{ padding: 20 }}><Text style={styles.warning}>{error}</Text></View>;
  if (!stationData) return null;

  return <ChargerDetailsPage onBack={actions.navigateBack} refreshing={refreshing} onRefresh={actions.onRefresh}>
    <LocalChargingDetails key={`${stationData.id}:${params.connectorId ?? ''}`} station={stationData} initialSoc={batteryPercent(params.initialSoc)}
      initialConnectorId={typeof params.connectorId === 'string' ? params.connectorId : undefined}
      targetSoc={batteryPercent(params.targetSoc)}
      initialVehicleId={chargingVehicleId(params.vehicleId)}>
      <TouchableOpacity accessibilityRole="button" onPress={actions.navigateToStation} style={styles.refresh}>
        <Text style={styles.provider}>Navigate to charger</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={bookmarkLoading || bookmarkSaving || !!bookmarkError}
        accessibilityState={{ disabled: bookmarkLoading || bookmarkSaving || !!bookmarkError, busy: bookmarkLoading || bookmarkSaving }}
        onPress={actions.handleToggleBookmark} style={[styles.refresh, (bookmarkLoading || bookmarkSaving || !!bookmarkError) && { opacity: 0.5 }]}>
        <Text style={styles.provider}>{bookmarkLoading ? 'Checking bookmark…' : bookmarkSaving ? 'Saving…'
          : isCurrentlyBookmarked ? 'Remove bookmark' : 'Save to bookmarks'}</Text>
      </TouchableOpacity>
      {!!bookmarkError && <>
        <Text style={styles.warning} accessibilityLiveRegion="polite">{bookmarkError}</Text>
        <TouchableOpacity accessibilityRole="button" onPress={actions.retryBookmark} style={styles.refresh}>
          <Text style={styles.provider}>Retry bookmark</Text>
        </TouchableOpacity>
      </>}
    </LocalChargingDetails>
  </ChargerDetailsPage>;
}
