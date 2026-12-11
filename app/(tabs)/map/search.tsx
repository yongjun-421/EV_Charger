import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '~/context/AuthContext';
import { useTripChargerPicker } from '~/viewModels/useTripChargerPicker';
import { searchTripChargers, type TripCharger } from '~/services/TripChargerService';

export default function Search() {
  const { user, token } = useAuth();
  const catalogue = useTripChargerPicker(token);
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [openError, setOpenError] = useState('');
  const results = useMemo(() => query.trim() ? searchTripChargers(catalogue.chargers, query) : [], [catalogue.chargers, query]);
  const historyKey = user ? `charger-searches:${user.id}` : '';
  useEffect(() => {
    let alive = true;
    setRecent([]);
    if (historyKey) void AsyncStorage.getItem(historyKey).then(raw => {
      const value: unknown = raw ? JSON.parse(raw) : [];
      if (alive && Array.isArray(value)) setRecent(value.filter((item): item is string => typeof item === 'string').slice(0, 5));
    }).catch(() => {});
    return () => { alive = false; };
  }, [historyKey]);

  const open = (charger: TripCharger) => {
    Keyboard.dismiss(); setOpenError('');
    if (query.trim() && historyKey) {
      const next = [query.trim(), ...recent.filter(item => item.toLowerCase() !== query.trim().toLowerCase())].slice(0, 5);
      setRecent(next); void AsyncStorage.setItem(historyKey, JSON.stringify(next)).catch(() => {});
    }
    if (charger.source === 'local') router.push({ pathname: '/station', params: { stationId: charger.id } });
    else if (charger.partnerStation) router.push({ pathname: '/partnerCharger', params: { station: JSON.stringify(charger.partnerStation) } });
    else setOpenError('This partner charger information is unavailable. Refresh the charger list and try again.');
  };

  return <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <View style={styles.searchRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to map" hitSlop={10}
        onPress={() => { Keyboard.dismiss(); router.replace('/map/map'); }} style={styles.back}>
        <MaterialIcons name="arrow-back" size={25} color="#25632B" />
      </Pressable>
      <View style={styles.search}>
        <MaterialIcons name="search" size={22} color="#637268" />
        <TextInput accessibilityLabel="Search chargers" value={query} onChangeText={setQuery} style={styles.input}
          placeholder="Search charger" placeholderTextColor="#7B8980" autoCorrect={false} autoCapitalize="none" returnKeyType="search" />
        {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear charger search" hitSlop={8} onPress={() => setQuery('')}>
          <MaterialIcons name="cancel" size={20} color="#637268" />
        </Pressable>}
      </View>
    </View>
    {!!recent.length && !query.trim() && <>
      <View style={styles.row}><Text style={styles.heading}>Recent searches</Text>
        <Pressable accessibilityRole="button" onPress={() => { setRecent([]); if (historyKey) void AsyncStorage.removeItem(historyKey).catch(() => {}); }}><Text style={styles.link}>Clear</Text></Pressable></View>
      {recent.map(item => <Pressable key={item} onPress={() => setQuery(item)} style={styles.recent}>
        <MaterialIcons name="history" size={20} color="#637268" /><Text>{item}</Text>
      </Pressable>)}
    </>}
    <Text style={styles.heading}>Search results</Text>
    {!token && <Text>Please sign in to search chargers.</Text>}
    {catalogue.loading && <ActivityIndicator color="#25632B" />}
    {[catalogue.error, ...catalogue.warnings, openError].filter(Boolean).map((message, index) => <Text key={index} style={styles.warning}>{message}</Text>)}
    {(catalogue.error || catalogue.warnings.length > 0 || openError) && <Pressable accessibilityRole="button" onPress={catalogue.reload} style={styles.retry}>
      <Text style={styles.link}>Refresh chargers</Text>
    </Pressable>}
    {results.map(charger => <Pressable key={`${charger.source}:${charger.id}`} accessibilityRole="button"
      accessibilityLabel={`Open ${charger.name}`} onPress={() => open(charger)} style={styles.card}>
      <MaterialIcons name="location-on" size={27} color="#2563EB" />
      <View style={styles.details}>
        <Text style={styles.name}>{charger.name}</Text>
        <Text style={styles.provider}>{charger.operator}</Text>
        <Text style={styles.address}>{charger.address}</Text>
        <Text style={styles.source}>{charger.source === 'local' ? 'LOCAL CHARGER' : 'PARTNER CHARGER'}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={23} color="#7B8980" />
    </Pressable>)}
    {!catalogue.loading && !catalogue.error && !results.length && <Text style={styles.address}>{query.trim()
      ? 'No matching chargers. Try another name or address.' : 'Search local and partner chargers by name, provider or address.'}</Text>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F7F5' }, content: { padding: 16, paddingBottom: 120, gap: 14 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' }, back: { paddingVertical: 12, paddingRight: 4 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12,
    minHeight: 48, backgroundColor: 'white', borderWidth: 1, borderColor: '#D5E1D8', borderRadius: 14 },
  input: { flex: 1, minHeight: 48, fontSize: 14, color: '#203529' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, heading: { fontSize: 17, color: '#374B3C', fontWeight: '600' },
  recent: { flexDirection: 'row', gap: 10, paddingVertical: 8 }, link: { color: '#25632B', fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: 'white', borderWidth: 1, borderColor: '#DDE6DF', borderRadius: 16 },
  details: { flex: 1, gap: 6 }, name: { fontSize: 18, color: '#203529', fontWeight: '700' },
  provider: { fontSize: 13, color: '#25632B' }, address: { color: '#637268', lineHeight: 20 },
  source: { fontSize: 10, letterSpacing: 0.8, fontWeight: '700', color: '#637268', marginTop: 2 },
  warning: { color: '#8A4B00', lineHeight: 21 }, retry: { paddingVertical: 10 },
});
