import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { formatTravelTime, formatTurnDistance, type UpcomingTurn } from '../models/NavigationGuidance';

type DrivingState = {
  loading: boolean; error: string; offRoute: boolean; rerouting: boolean; rerouteError?: string;
  upcomingTurn: UpcomingTurn | null; remainingSeconds: number | null; remaining: number | null;
  facingHint?: string | null;
};

function status(navigation: DrivingState) {
  if (navigation.error) return navigation.error;
  if (navigation.loading) return 'Getting your GPS position…';
  if (navigation.rerouting) return 'Finding a new route…';
  if (navigation.offRoute) return navigation.rerouteError || 'Updating your route…';
  return '';
}

export function NavigationTurnBanner({ navigation }: { navigation: DrivingState }) {
  const message = status(navigation), turn = message ? null : navigation.upcomingTurn;
  return <View style={styles.banner} accessibilityLiveRegion="polite">
    <View style={styles.maneuver}>
      {navigation.loading || navigation.rerouting ? <ActivityIndicator size="large" color="white" />
        : <MaterialIcons name={turn?.icon ?? 'navigation'} size={54} color="white" />}
    </View>
    <View style={styles.instructions}>
      <Text style={styles.distance}>{message ? 'Navigation' : turn ? formatTurnDistance(turn.distance) : 'Follow the blue route'}</Text>
      <Text style={styles.road}>{message || turn?.instruction || 'Turn instructions unavailable'}</Text>
      {!message && !!navigation.facingHint && <Text style={styles.hint}>{navigation.facingHint}</Text>}
    </View>
  </View>;
}

export function NavigationArrivalBar({ navigation, onStop, onRetry }: {
  navigation: DrivingState; onStop: () => void; onRetry: () => void;
}) {
  const ready = !status(navigation);
  const seconds = ready && navigation.remainingSeconds != null && Number.isFinite(navigation.remainingSeconds)
    && navigation.remainingSeconds >= 0 ? navigation.remainingSeconds : null;
  const metres = ready && navigation.remaining != null && Number.isFinite(navigation.remaining)
    && navigation.remaining >= 0 ? navigation.remaining : null;
  const arrival = seconds === null ? null : new Date(Date.now() + seconds * 1000)
    .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const distance = metres === null ? null : metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres)} m`;
  return <View style={styles.arrivalBar}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Stop navigation" onPress={onStop} style={styles.stop}>
      <MaterialIcons name="close" size={30} color="#25632B" />
    </TouchableOpacity>
    <View style={styles.estimate}>
      <Text style={styles.time}>{seconds === null ? 'Updating…' : formatTravelTime(seconds)}</Text>
      <Text style={styles.arrival}>{[distance, arrival].filter(Boolean).join(' · ') || 'Waiting for route details'}</Text>
      <Text style={styles.disclaimer}>Estimated · traffic may change</Text>
    </View>
    {(navigation.offRoute || !!navigation.error) && !navigation.rerouting && <TouchableOpacity
      accessibilityRole="button" accessibilityLabel="Retry navigation" onPress={onRetry} style={styles.retry}>
      <MaterialIcons name="refresh" size={28} color="#25632B" />
    </TouchableOpacity>}
  </View>;
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#006653', borderRadius: 18,
    paddingHorizontal: 18, paddingVertical: 20, gap: 16, elevation: 5 },
  maneuver: { width: 56, alignItems: 'center' },
  instructions: { flex: 1, gap: 5 },
  distance: { color: '#D5EEE7', fontSize: 18, fontWeight: '600' },
  road: { color: 'white', fontSize: 24, fontWeight: '700', lineHeight: 30 },
  hint: { color: '#D5EEE7', fontSize: 13, marginTop: 3 },
  arrivalBar: { backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', gap: 14, elevation: 8 },
  stop: { width: 54, height: 54, borderRadius: 27, borderWidth: 1, borderColor: '#CAD8CC',
    justifyContent: 'center', alignItems: 'center' },
  estimate: { flex: 1, alignItems: 'center', gap: 3 },
  time: { color: '#25632B', fontWeight: '700', fontSize: 30 },
  arrival: { color: '#374151', fontSize: 16 },
  disclaimer: { color: '#606C62', fontSize: 11, textAlign: 'center' },
  retry: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
