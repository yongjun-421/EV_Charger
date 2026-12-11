import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '~/context/AuthContext';
import { useChargingCostEstimate } from '~/viewModels/useChargingCostEstimate';
import type { EstimateSource } from '~/services/ChargingEstimateService';

export default function EstimateChargingCost() {
  const params = useLocalSearchParams<{ source?: string; locationId?: string; connectorId?: string }>();
  const { token } = useAuth();
  const source = params.source === 'local' ? 'local' : params.source === 'ocpi' ? 'ocpi' : null;
  const id = typeof params.locationId === 'string' ? params.locationId : '';
  const connector = typeof params.connectorId === 'string' ? params.connectorId : '';
  return !token ? <Text>Please sign in to estimate charging cost.</Text> : !source || !id ? <Text>Choose a charger from the map to estimate its cost.</Text>
    : <EstimateContent key={`${token}:${source}:${id}:${connector}`} source={source} locationId={id} connectorId={connector} />;
}
function EstimateContent({ source, locationId, connectorId }: { source: EstimateSource; locationId: string; connectorId: string }) {
  const vm = useChargingCostEstimate(source, locationId, connectorId);
  const insets = useSafeAreaInsets(); const quote = vm.quote;
  return <ScrollView style={styles.page} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28, gap: 16 }}>
    <Stack.Screen options={{ title: 'Estimate charging cost' }} />
    <Text style={styles.title}>{vm.location?.station ?? 'Charging cost estimate'}</Text>
    {vm.location && <Text style={styles.secondary}>{vm.location.provider}</Text>}
    {vm.loading && <ActivityIndicator color="#25632B" />}
    {!!vm.error && <Text accessibilityLiveRegion="polite" style={styles.notice}>{vm.error}</Text>}
    <TouchableOpacity accessibilityRole="button" disabled={vm.loading || vm.busy} style={styles.button} onPress={vm.refresh}><Text style={styles.green}>Refresh prices</Text></TouchableOpacity>
    {vm.location && <>
      <Text style={styles.heading}>Choose a connector</Text>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {vm.location.connectors.map(c => <TouchableOpacity key={c.id} accessibilityRole="radio" accessibilityState={{ checked: vm.connector?.id === c.id }}
          style={[styles.card, vm.connector?.id === c.id && styles.selected]} onPress={() => vm.select(c.id)}>
          <Text style={styles.heading}>{vm.connector?.id === c.id ? '● ' : '○ '}{c.standard} · {c.power_kw === null ? 'Power unavailable' : `${c.power_kw} kW`}</Text>
          <Text style={styles.secondary}>{c.label} · {c.availability}</Text>
          {!c.can_estimate && <Text style={styles.warning}>{c.unavailable_reason}</Text>}
        </TouchableOpacity>)}
      </View>
      {!vm.location.connectors.length && <Text style={styles.warning}>No connectors are listed for this station.</Text>}
      {!!vm.location.connectors.length && !vm.connector && <Text style={styles.warning}>The selected connector is no longer available. Choose another connector above.</Text>}
      <Text style={styles.heading}>Estimate by</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(['energy', 'duration'] as const).map(mode => <TouchableOpacity key={mode} accessibilityRole="radio" accessibilityState={{ checked: vm.mode === mode }}
          style={[styles.tab, vm.mode === mode && styles.selected]} onPress={() => vm.changeMode(mode)}><Text style={styles.green}>{mode === 'energy' ? 'Energy (kWh)' : 'Time (minutes)'}</Text></TouchableOpacity>)}
      </View>
      <Text>{vm.mode === 'energy' ? 'Energy to add (kWh)' : 'Charging time (minutes)'}</Text>
      <TextInput accessibilityLabel={vm.mode === 'energy' ? 'Expected energy in kWh' : 'Expected charging time in minutes'} value={vm.value} onChangeText={vm.changeValue}
        keyboardType="decimal-pad" placeholder={vm.mode === 'energy' ? 'e.g. 10' : 'e.g. 30'} maxLength={9} style={styles.input} />
      <Text style={styles.secondary}>Assumes charging starts now at the connector power shown. Actual charging speed may vary.</Text>
      <TouchableOpacity accessibilityRole="button" disabled={vm.loading || vm.busy || !vm.connector?.can_estimate} onPress={vm.calculate}
        style={[styles.pay, (vm.loading || vm.busy || !vm.connector?.can_estimate) && { opacity: 0.5 }]}>
        <Text style={styles.payText}>{vm.busy ? 'Calculating…' : 'Calculate estimate'}</Text>
      </TouchableOpacity>
    </>}
    {quote && <View style={styles.card}>
      <Text style={styles.heading}>Estimated total</Text>
      <Text style={styles.total}>MYR {quote.breakdown.total.toFixed(2)}</Text>
      <Text>{quote.estimated_energy_kwh.toFixed(3)} kWh · approximately {quote.duration_minutes.toFixed(2)} minutes</Text>
      <Text style={styles.secondary}>Starting: {new Date(quote.starts_at).toLocaleString('en-MY', { timeZone: quote.time_zone })}</Text>
      <Text style={styles.secondary}>{quote.assumptions}</Text>
      {quote.breakdown.lines.map((line, index) => <View key={index} style={styles.line}>
        <Text style={styles.heading}>{line.type === 'ENERGY' ? 'Energy' : line.type === 'TIME' ? 'Charging time' : 'Session fee'}</Text>
        <Text>{line.billed_quantity.toFixed(line.type === 'FLAT' ? 0 : 4)} {line.unit} × MYR {line.unit_price.toFixed(2)}</Text>
        {line.billed_quantity > line.quantity && <Text style={styles.secondary}>Includes the tariff's billing increment.</Text>}
        <Text>MYR {line.subtotal.toFixed(2)} + tax MYR {line.tax.toFixed(2)}</Text>
      </View>)}
      <Text>Subtotal: MYR {quote.breakdown.subtotal.toFixed(2)}</Text><Text>Tax: MYR {quote.breakdown.tax.toFixed(2)}</Text>
      <Text style={styles.secondary}>Estimate only. No charging session, reservation or payment has been created.</Text>
    </View>}
    <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/map/map')}><Text style={styles.green}>Back to charger</Text></TouchableOpacity>
  </ScrollView>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F9F7' }, title: { fontSize: 24, fontWeight: '700', color: '#25632B' },
  heading: { fontSize: 16, fontWeight: '600', color: '#222' }, green: { color: '#25632B', fontWeight: '600' },
  secondary: { color: '#555', fontSize: 14, lineHeight: 21 }, warning: { color: '#8A4B00', lineHeight: 21 },
  notice: { color: '#8A4B00', backgroundColor: '#FFF6DD', padding: 12, borderRadius: 10, lineHeight: 22 },
  card: { padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#DDD', backgroundColor: 'white', gap: 9 },
  selected: { borderColor: '#388E3C', backgroundColor: '#E8F5E9' }, tab: { flex: 1, padding: 13, borderWidth: 1, borderColor: '#DDD', borderRadius: 10, alignItems: 'center' },
  input: { padding: 15, borderWidth: 1, borderColor: '#CCC', borderRadius: 10, backgroundColor: 'white', fontSize: 22 },
  pay: { padding: 16, borderRadius: 10, backgroundColor: '#25632B', alignItems: 'center' }, payText: { color: 'white', fontSize: 16, fontWeight: '700' },
  button: { padding: 14, borderRadius: 10, backgroundColor: '#E8F5E9', alignItems: 'center' },
  total: { fontSize: 32, fontWeight: '700', color: '#25632B' }, line: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEE', gap: 5 },
});
