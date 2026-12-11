import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import ChargerDetailsCard from './ChargerDetailsCard';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';
import type { RoamingStation } from '../services/RoamingService';

export default function PartnerBookmarkCard({ bookmark, onPress, onRemove, showConnectors = true }: {
  bookmark: { partner_station?: RoamingStation | null; unavailable?: boolean };
  onPress: () => void; onRemove?: () => void; showConnectors?: boolean;
}) {
  const station = bookmark.partner_station;
  const available = !!station && !bookmark.unavailable;
  return <View style={{ borderWidth: 1, borderColor: '#DDD', borderRadius: 12, padding: 16, marginBottom: 12, backgroundColor: 'white' }}>
    <ChargerDetailsCard name={station?.name ?? 'Saved partner charger'} provider={station?.operator ?? 'Partner charging network'}
      address={station?.address ?? ''} onOpenDetails={available ? onPress : undefined} showConnectors={showConnectors}
      notice={!available ? <Text style={styles.warning}>This charger is no longer listed.</Text> : undefined}
      onReserve={available && station.is_simulated ? () => router.push({ pathname: '/schedulePartnerReservation',
        params: { locationId: station.id, stationName: station.name } }) : undefined}
      connectors={(station?.connectors ?? []).map((connector, index) => ({
        id: String(index), type: connector.standard, label: `Bay ${index + 1}`, powerKw: connector.power_kw,
        availability: connector.availability,
        price: <Text style={styles.secondary}>View charger details for current prices.</Text>,
      }))}>
      {!!onRemove && <TouchableOpacity accessibilityRole="button" onPress={onRemove} style={styles.refresh}>
        <Text style={styles.provider}>Remove bookmark</Text>
      </TouchableOpacity>}
    </ChargerDetailsCard>
  </View>;
}
