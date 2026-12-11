import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { tripConnectorLabel, type TripConnectorStandard } from '../../models/TripConnector';

type ChargingStopEstimate = {
  station: string; arrival_soc: number; target_soc: number; energy_kwh: number;
  power_kw: number | null; duration_minutes: number | null; cost: number | null;
  unavailable_reason?: string | null;
  from_soc?: number;
  connector?: string;
};
export type TripChargingEstimate = {
  battery_capacity_kwh: number; current_soc: number; target_soc: number;
  duration_minutes: number | null; cost: number | null; energy_kwh: number;
  currency: string; stops: ChargingStopEstimate[];
  requested_standard?: TripConnectorStandard | null;
  excludes_en_route_charging?: boolean;
};
const minutes = (value: number | null) => value === null || !Number.isFinite(value) ? 'Unavailable'
  : value === 0 ? '0 min' : value < 1 ? 'Less than 1 min' : `${Math.ceil(value)} min`;
const money = (value: number | null) => value === null || !Number.isFinite(value) ? 'Unavailable' : `RM ${value.toFixed(2)}`;

export default function TripEstimateSummary({ driveMinutes, estimate }: {
  driveMinutes: number; estimate: TripChargingEstimate;
}) {
  return <View style={styles.card}>
    <Text style={styles.title}>Trip estimate</Text>
    <Text style={styles.body}>{estimate.battery_capacity_kwh} kWh battery · Current {estimate.current_soc}% · Charge to {estimate.target_soc}%</Text>
    {!!estimate.requested_standard && <Text style={styles.body}>Charger type: {tripConnectorLabel(estimate.requested_standard)}</Text>}
    <View style={styles.row}><Text style={styles.label}>Driving time</Text><Text style={styles.value}>{minutes(driveMinutes)}</Text></View>
    <View style={styles.row}><Text style={styles.label}>Charging time</Text><Text style={styles.value}>{minutes(estimate.duration_minutes)}</Text></View>
    <View style={styles.row}><Text style={styles.label}>Charging cost</Text><Text style={styles.value}>{money(estimate.cost)}</Text></View>
    {estimate.duration_minutes !== null && <View style={styles.row}>
      <Text style={styles.label}>{estimate.excludes_en_route_charging ? 'Driving + selected charge' : 'Total time'}</Text><Text style={styles.value}>{minutes(driveMinutes + estimate.duration_minutes)}</Text>
    </View>}
    {estimate.stops.map((stop, index) => <View key={index} style={styles.stop}>
      <Text style={styles.label}>{stop.station}</Text>
      {!!stop.connector && <Text style={styles.body}>{stop.connector}</Text>}
      <Text style={styles.body}>Charging range {stop.from_soc ?? stop.arrival_soc}% → {Math.max(stop.from_soc ?? stop.arrival_soc, stop.target_soc)}%</Text>
      <Text style={styles.body}>Estimated battery on arrival: {stop.arrival_soc}%</Text>
      <Text style={styles.body}>{stop.energy_kwh.toFixed(2)} kWh to add{stop.power_kw ? ` · ${stop.power_kw} kW connector` : ''}</Text>
      {stop.energy_kwh === 0 && <Text style={styles.body}>Your battery is already at or above the target. No charging needed.</Text>}
      {!!stop.unavailable_reason && <Text style={styles.notice}>{stop.unavailable_reason}</Text>}
    </View>)}
    {!estimate.stops.length ? <Text style={styles.body}>No charging stop is needed for this route. Choose a charger as the destination to estimate charging to your target there.</Text>
      : <Text style={styles.body}>Charging cost and time use your entered current-to-target battery range, connector power and prices at the estimated charging time. Energy used while driving is shown separately. Actual charging may take longer as the battery fills.</Text>}
    {estimate.excludes_en_route_charging && <Text style={styles.notice}>This quote covers the selected battery range at your destination. Additional charging needed on the way is not included.</Text>}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#F0F8F1', borderRadius: 14, borderWidth: 1, borderColor: '#C7DFC9', padding: 16, marginBottom: 14, gap: 10 },
  title: { color: '#25632B', fontSize: 20, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  label: { color: '#263C29', fontSize: 15, fontWeight: '600', flexShrink: 1 },
  value: { color: '#25632B', fontSize: 17, fontWeight: '700' },
  body: { color: '#526455', fontSize: 12, lineHeight: 18 },
  stop: { borderTopWidth: 1, borderTopColor: '#C7DFC9', paddingTop: 10, gap: 4 },
  notice: { color: '#8A4B00', fontSize: 12, lineHeight: 18 },
});
