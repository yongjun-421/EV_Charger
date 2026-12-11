import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTariffViewModel } from '~/viewModels/useTariffViewModel';
import type { ChargingTariff, PriceType } from '~/models/TariffModel';

const rateLabels: Record<PriceType, { name: string; unit: string }> = {
  ENERGY: { name: 'Energy', unit: '/ kWh' },
  FLAT: { name: 'Session fee', unit: '/ session' },
  TIME: { name: 'Charging time', unit: '/ hour' },
  PARKING_TIME: { name: 'Parking time', unit: '/ hour' },
};
const dateLabel = (value: string) => new Date(value).toLocaleString('en-MY', {
  year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
});

function TariffCard({ tariff }: { tariff: ChargingTariff }) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>PRICING</Text>
      <Text style={styles.title}>{tariff.name}</Text>
      <Text style={styles.secondary}>Tariff {tariff.id} · {tariff.status}</Text>
      {tariff.elements.map((element, i) => (
        <View key={i} style={styles.priceGroup}>
          <Text style={styles.label}>{element.label || 'Price conditions'}</Text>
          {element.rates.map((rate, j) => (
            <View key={j} style={styles.rate}>
              <Text style={styles.label}>{rateLabels[rate.type].name}</Text>
              <Text style={styles.amount}>
                {tariff.currency} {rate.price.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
                <Text style={styles.unit}> {rateLabels[rate.type].unit}</Text>
              </Text>
              <Text style={styles.secondary}>{rate.billing_increment}</Text>
              {rate.tax_note && <Text style={styles.secondary}>{rate.tax_note}</Text>}
            </View>
          ))}
          <View style={styles.conditions}>
            {element.conditions.length ? element.conditions.map((condition, index) => (
              <Text key={index} style={styles.body}>• {condition}</Text>
            )) : <Text style={styles.body}>No additional conditions supplied.</Text>}
          </View>
        </View>
      ))}
      <Text style={styles.body}>{tariff.tax_note}</Text>
      <View style={styles.divider} />
      <Text style={styles.secondary}>Effective from</Text>
      <Text style={styles.body}>{tariff.valid_from ? dateLabel(tariff.valid_from) : 'Not specified'}</Text>
      <Text style={[styles.secondary, { marginTop: 12 }]}>Valid until</Text>
      <Text style={styles.body}>{tariff.valid_to ? dateLabel(tariff.valid_to) : 'No end date supplied'}</Text>
    </View>
  );
}

export default function TariffScreen() {
  const params = useLocalSearchParams<{ mode?: string | string[]; locationId?: string | string[] }>();
  const isDemo = params.mode === 'demo';
  const locationId = typeof params.locationId === 'string' ? params.locationId : '';
  const vm = useTariffViewModel(isDemo, locationId);
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      <Stack.Screen options={{ title: 'Tariff Information', headerStyle: { backgroundColor: '#101827' }, headerTintColor: '#F4F7FB' }} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}>
        {(isDemo || vm.location?.is_simulated) && (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>{isDemo ? 'DEMO PREVIEW' : 'SIMULATED PARTNER NETWORK'}</Text>
            <Text style={styles.bannerText}>{isDemo ? 'Fictional station and prices. No live provider is connected and no payment will be taken.' : 'Fictional station and prices received through the partner connection. No real charging or payment is available.'}</Text>
          </View>
        )}
        {vm.notice && <Text style={styles.bannerText} accessibilityLiveRegion="polite">{vm.notice}</Text>}
        {vm.location?.stale && <View style={styles.banner}><Text style={styles.bannerText}>{vm.location.warning || 'Prices and availability may be out of date. Refresh before relying on them.'}</Text></View>}
        {vm.loading ? (
          <View style={styles.state} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color="#00C6A2" />
            <Text style={styles.body}>Loading tariff information…</Text>
          </View>
        ) : vm.error ? (
          <View style={styles.card} accessibilityLiveRegion="polite">
            <MaterialIcons name="info-outline" size={30} color="#FBBF24" />
            <Text style={styles.title}>Pricing unavailable</Text>
            <Text style={styles.body}>{vm.error}</Text>
            <TouchableOpacity accessibilityRole="button" disabled={vm.isRefreshing} style={styles.button} onPress={vm.reload}>
              <Text style={styles.buttonText}>{vm.isRefreshing ? 'Refreshing…' : 'Try again'}</Text>
            </TouchableOpacity>
          </View>
        ) : vm.location && (
          <>
            <View style={styles.card}>
              <Text style={styles.eyebrow}>{vm.location.operator}</Text>
              <Text style={styles.title}>{vm.location.name}</Text>
              <Text style={styles.secondary}>{vm.location.address}</Text>
              <View style={styles.divider} />
              <Text style={styles.label}>Choose a connector</Text>
              <View style={styles.connectors}>
                {vm.location.connectors.map(connector => (
                  <TouchableOpacity key={connector.id} accessibilityRole="button"
                    accessibilityState={{ selected: vm.connector?.id === connector.id }}
                    accessibilityLabel={`${connector.label}, ${connector.standard}, ${connector.power_kw === null ? 'power not supplied' : connector.power_kw + ' kilowatts'}, ${connector.availability}`}
                    onPress={() => vm.selectConnector(connector.id)}
                    style={[styles.connector, vm.connector?.id === connector.id && styles.selected]}>
                    <Text style={styles.label}>{connector.label} · {connector.standard}</Text>
                    <Text style={styles.secondary}>{connector.power_kw === null ? 'Power not supplied' : `${connector.power_kw} kW`} · {connector.availability}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {!vm.location.connectors.length && <Text style={styles.body}>No connectors are listed for this station yet.</Text>}
            </View>
            {vm.connector?.pricing_warning && <Text style={styles.bannerText}>{vm.connector.pricing_warning}</Text>}
            {vm.connector && (vm.connector.tariffs.length ? vm.connector.tariffs.map((tariff, i) => (
              <TariffCard key={`${tariff.id}-${i}`} tariff={tariff} />
            )) : (
              <View style={styles.card}>
                <Text style={styles.title}>No tariff available</Text>
                <Text style={styles.body}>Pricing has not been provided for {vm.connector.label}. This does not mean charging is free.</Text>
              </View>
            ))}
            <Text style={styles.secondary}>{isDemo ? 'Sample data timestamp' : 'Provider data last updated'}: {dateLabel(vm.location.last_updated)}</Text>
            {!isDemo && <Text style={styles.secondary}>Last received: {vm.location.synced_at ? dateLabel(vm.location.synced_at) : 'Not available'}</Text>}
            <Text style={styles.secondary}>Dates and times are shown in your device’s time zone.</Text>
            <TouchableOpacity accessibilityRole="button" disabled={vm.isRefreshing} onPress={vm.reload} style={styles.button}>
              <Text style={styles.buttonText}>{vm.isRefreshing ? 'Refreshing…' : 'Refresh information'}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0B1220' },
  content: { padding: 18, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  banner: { backgroundColor: '#292415', borderColor: '#75602A', borderWidth: 1, borderRadius: 14, padding: 16, gap: 6 },
  bannerTitle: { color: '#FBD777', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  bannerText: { color: '#F6E8C8', fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: '#151F30', borderRadius: 18, padding: 20, gap: 10, borderWidth: 1, borderColor: '#263449' },
  eyebrow: { color: '#40DEBD', fontWeight: '700', fontSize: 12, letterSpacing: 1 },
  title: { color: '#F4F7FB', fontSize: 22, fontWeight: '700' },
  secondary: { color: '#AEBBD0', fontSize: 13, lineHeight: 20 },
  body: { color: '#DFE7F2', fontSize: 15, lineHeight: 23 },
  label: { color: '#E9EFF8', fontSize: 15, fontWeight: '600' },
  divider: { height: 1, backgroundColor: '#304058', marginVertical: 8 },
  connectors: { gap: 10, marginTop: 4 },
  connector: { padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#3C4D66', minHeight: 64, gap: 4 },
  selected: { backgroundColor: '#123C38', borderColor: '#40DEBD' },
  priceGroup: { backgroundColor: '#0D1927', borderRadius: 12, padding: 16, marginVertical: 6, gap: 12 },
  rate: { gap: 6 },
  amount: { color: '#40DEBD', fontWeight: '700', fontSize: 29, flexShrink: 1 },
  unit: { color: '#BAC8DA', fontSize: 15, fontWeight: '400' },
  conditions: { borderTopColor: '#304058', borderTopWidth: 1, paddingTop: 12, gap: 6 },
  button: { minHeight: 48, borderRadius: 12, backgroundColor: '#00C6A2', padding: 14, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  buttonText: { color: '#062E29', fontSize: 16, fontWeight: '700' },
  state: { paddingVertical: 56, gap: 18, alignItems: 'center' },
});
