import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTripChargerPicker } from '../../viewModels/useTripChargerPicker';
import { searchTripChargers, type TripCharger } from '../../services/TripChargerService';
import ChargerMapMarker from '../ChargerMapMarker';
import NavigationUserMarker from '../NavigationUserMarker';
import { useInAppNavigation } from '../../viewModels/useInAppNavigation';

export default function TripChargerPicker({ token, onClose, onSelect }: {
  token: string | null; onClose: () => void; onSelect: (charger: TripCharger) => void;
}) {
  const vm = useTripChargerPicker(token);
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');
  const centeredOnUser = useRef(false);
  const location = useInAppNavigation(null, map, undefined, true, false);
  const matches = useMemo(() => searchTripChargers(vm.chargers, query), [vm.chargers, query]);
  const insets = useSafeAreaInsets();
  const fitChargers = () => {
    const points = [...vm.chargers, ...(location.fix ? [location.fix] : [])];
    if (points.length) map.current?.fitToCoordinates(points, {
      edgePadding: { top: 60, left: 55, right: 55, bottom: 60 }, animated: true,
    });
  };
  useEffect(() => {
    if (!location.visible) { centeredOnUser.current = false; setReady(false); }
  }, [location.visible]);
  useEffect(() => {
    if (!ready || !location.visible || !location.fix || centeredOnUser.current || query.trim() || vm.selected) return;
    centeredOnUser.current = true;
    map.current?.animateCamera({ center: { latitude: location.fix.latitude, longitude: location.fix.longitude }, pitch: 0, zoom: 17 }, { duration: 350 });
  }, [ready, location.visible, location.fix, query, vm.selected]);
  useEffect(() => {
    if (!ready || !query.trim() || !matches.length) return;
    if (matches.length === 1) map.current?.animateToRegion({ latitude: matches[0].latitude, longitude: matches[0].longitude,
      latitudeDelta: 0.005, longitudeDelta: 0.005 }, 350);
    else map.current?.fitToCoordinates(matches, { edgePadding: { top: 100, left: 55, right: 55, bottom: 60 }, animated: true });
  }, [ready, query, matches]);
  const select = (charger: TripCharger) => {
    vm.select(charger); setQuery(''); Keyboard.dismiss();
    map.current?.animateToRegion({ latitude: charger.latitude, longitude: charger.longitude,
      latitudeDelta: 0.005, longitudeDelta: 0.005 }, 350);
  };
  return <Modal visible animationType="slide" onRequestClose={onClose}>
    <View style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Cancel charger selection" style={styles.close}>
          <MaterialIcons name="arrow-back" size={26} color="#222" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}><Text style={styles.title}>Choose destination charger</Text><Text style={styles.body}>Tap a charger pin on the map</Text></View>
      </View>
      <View style={styles.search}>
        <MaterialIcons name="search" size={22} color="#637268" />
        <TextInput accessibilityLabel="Search destination chargers" placeholder="Search charger"
          placeholderTextColor="#7B8980" value={query} autoCorrect={false} autoCapitalize="none" returnKeyType="search"
          onChangeText={value => { setQuery(value); vm.clearSelection(); }} style={styles.searchInput} />
        {!!query && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear charger search" hitSlop={10} onPress={() => setQuery('')}>
          <MaterialIcons name="cancel" size={20} color="#637268" />
        </TouchableOpacity>}
      </View>
      <View style={styles.mapArea}>
        {location.visible && <MapView ref={map} provider={PROVIDER_GOOGLE} style={StyleSheet.absoluteFillObject} userInterfaceStyle="light"
          initialRegion={{ latitude: 3.139, longitude: 101.687, latitudeDelta: 0.15, longitudeDelta: 0.15 }}
          onMapReady={() => { setReady(true); location.onMapReady(); }} showsUserLocation={false} showsMyLocationButton={false}>
          {location.fix && <NavigationUserMarker coordinate={location.fix} heading={null} active={false} path={[]} />}
          {matches.map(charger => <ChargerMapMarker key={`${charger.source}:${charger.id}`} coordinate={charger}
            partner={charger.source === 'ocpi'} userLocation={location.fix} title={charger.name} description={charger.operator}
            onPress={() => select(charger)} />)}
        </MapView>}
        <TouchableOpacity style={styles.fit} onPress={() => { setQuery(''); Keyboard.dismiss(); fitChargers(); }} accessibilityRole="button" disabled={!vm.chargers.length}>
          <MaterialIcons name="zoom-out-map" size={20} color="#25632B" /><Text style={styles.link}>Show all chargers</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.recenter} accessibilityRole="button" accessibilityLabel="Show my current location"
          disabled={location.locating} onPress={() => { Keyboard.dismiss(); void location.recenter(); }}>
          {location.locating ? <ActivityIndicator color="#25632B" /> : <MaterialIcons name="my-location" size={25} color="#25632B" />}
        </TouchableOpacity>
        {!!query.trim() && <View style={styles.results}>
          <FlatList style={styles.resultList} data={matches} keyExtractor={item => `${item.source}:${item.id}`} keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.noResults}>{vm.loading ? 'Loading chargers…' : 'No matching chargers. Try another name or address.'}</Text>}
            renderItem={({ item }) => <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Select ${item.name}`}
              style={styles.result} onPress={() => select(item)}>
              <MaterialIcons name="location-on" size={23} color="#2563EB" />
              <View style={styles.resultCopy}>
                <Text style={styles.resultName}>{item.name}</Text>
                <Text style={styles.resultAddress} numberOfLines={2}>{item.address || item.operator}</Text>
                <Text style={styles.resultSource}>{item.source === 'local' ? 'Local charger' : 'Partner charger'}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color="#7B8980" />
            </TouchableOpacity>} />
        </View>}
      </View>
      <View style={styles.panelShell}>
      <View style={styles.handle} />
      <ScrollView style={styles.panelScroll} contentContainerStyle={styles.panel} showsVerticalScrollIndicator={false}>
        <View style={styles.legend}>
          <View style={styles.badge}>
            <MaterialIcons name="location-on" size={16} color="#2563EB" />
            <Text style={styles.badgeText}>Local &amp; partner chargers</Text>
          </View>
        </View>
        {vm.loading && <ActivityIndicator color="#25632B" />}
        {!!location.error && <Text accessibilityLiveRegion="polite" style={styles.warning}>{location.error} You can still search and select a charger.</Text>}
        {!token && <Text style={styles.warning}>Sign in to choose a charger.</Text>}
        {!!vm.error && <Text accessibilityLiveRegion="polite" style={styles.warning}>{vm.error}</Text>}
        {vm.warnings.map((warning, index) => <Text key={index} style={styles.warning}>{warning}</Text>)}
        {(!!vm.error || !!vm.warnings.length) && <TouchableOpacity accessibilityRole="button" disabled={vm.loading} onPress={vm.reload} style={styles.secondary}>
          <Text style={styles.link}>Retry loading chargers</Text>
        </TouchableOpacity>}
        {!vm.loading && !vm.error && token && !vm.chargers.length && <Text style={styles.body}>No chargers are listed yet.</Text>}
        {vm.selected ? <>
          <Text style={styles.title}>{vm.selected.name}</Text>
          <Text style={styles.body}>{vm.selected.operator}</Text>
          {!!vm.selected.address && <Text style={styles.body}>{vm.selected.address}</Text>}
          {vm.selected.simulated && <Text style={styles.warning}>Simulated provider charger</Text>}
          {vm.selected.stale && <Text style={styles.warning}>Charger information is out of date. Check availability before charging.</Text>}
          <TouchableOpacity accessibilityRole="button" style={styles.confirm} onPress={() => { if (vm.selected) onSelect(vm.selected); }}>
            <Text style={styles.confirmText}>Use as destination</Text>
          </TouchableOpacity>
        </> : <View style={styles.selectionHint}>
          <View style={styles.hintIcon}><MaterialIcons name="add-location-alt" size={26} color="#25632B" /></View>
          <View style={styles.hintCopy}>
            <Text style={styles.hintTitle}>Choose your charging stop</Text>
            <Text style={styles.hintText}>Tap a pin to view its details and set your destination.</Text>
          </View>
        </View>}
        <TouchableOpacity accessibilityRole="button" style={styles.cancel} onPress={onClose}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
      </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'white' }, header: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  close: { padding: 10 }, title: { color: '#222', fontSize: 18, fontWeight: '700' }, body: { color: '#555', lineHeight: 21 },
  mapArea: { flex: 1, minHeight: 180 },
  search: { marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 12, minHeight: 48,
    backgroundColor: '#F5F8F5', borderWidth: 1, borderColor: '#DAE4DD', borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minHeight: 48, fontSize: 14, color: '#203529' },
  results: { position: 'absolute', top: 8, left: 12, right: 12, maxHeight: '66%', backgroundColor: 'white',
    borderRadius: 16, borderWidth: 1, borderColor: '#DFE8E1', elevation: 6, overflow: 'hidden' },
  resultList: { flexGrow: 0, flexShrink: 1 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  resultCopy: { flex: 1, gap: 3 }, resultName: { color: '#203529', fontSize: 15, fontWeight: '700' },
  resultAddress: { color: '#637268', fontSize: 12, lineHeight: 17 }, resultSource: { color: '#25632B', fontSize: 11 },
  noResults: { padding: 18, color: '#637268', lineHeight: 20 },
  recenter: { position: 'absolute', right: 12, bottom: 36, width: 48, height: 48, borderRadius: 24,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'white', elevation: 4 },
  panelShell: { flexShrink: 1, maxHeight: '44%', marginTop: -18, backgroundColor: 'white',
    borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10,
    shadowColor: '#203529', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 5 },
  handle: { width: 38, height: 4, backgroundColor: '#D5DED7', borderRadius: 2, alignSelf: 'center', marginBottom: 2 },
  panelScroll: { flexGrow: 0, flexShrink: 1 },
  panel: { padding: 18, paddingTop: 12, gap: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#EDF3FE' },
  badgeText: { fontSize: 12, fontWeight: '600', color: '#2454B8' },
  selectionHint: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14,
    borderWidth: 1, borderColor: '#E2EAE4', backgroundColor: '#F7FAF7', borderRadius: 16 },
  hintIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E8F2E9', alignItems: 'center', justifyContent: 'center' },
  hintCopy: { flex: 1, gap: 4 }, hintTitle: { color: '#203529', fontSize: 15, fontWeight: '700' },
  hintText: { color: '#637268', fontSize: 13, lineHeight: 19 },
  cancel: { minHeight: 48, borderWidth: 1, borderColor: '#D5E1D8', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#34543E', fontSize: 15, fontWeight: '600' },
  fit: { position: 'absolute', right: 12, top: 12, backgroundColor: 'white', borderRadius: 24, padding: 12, flexDirection: 'row', gap: 6, elevation: 3 },
  link: { color: '#25632B', fontWeight: '600' }, warning: { color: '#8A4B00', lineHeight: 21 },
  confirm: { backgroundColor: '#25632B', borderRadius: 12, padding: 16, alignItems: 'center' },
  confirmText: { color: 'white', fontSize: 16, fontWeight: '700' },
  secondary: { padding: 12, alignItems: 'center' },
});
