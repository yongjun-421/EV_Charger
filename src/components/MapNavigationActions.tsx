import React from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { TouchableOpacity } from '@gorhom/bottom-sheet';
import { FontAwesome5 } from '@expo/vector-icons';

// Scroll clearance for the tab bar and its raised QR button.
export const MAP_NAVIGATION_CLEARANCE = 120;

export default function MapNavigationActions({ active, busy, canStart, preparing = false, onStart, onStop }: {
  active: boolean; busy: boolean; canStart: boolean; preparing?: boolean; onStart: () => void; onStop: () => void;
}) {
  const disabled = !active && (busy || !canStart);
  const waiting = !active && (busy || preparing);
  const label = active ? 'Stop navigation' : busy ? 'Starting navigation…' : preparing ? 'Preparing route…' : 'Start navigation';
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled, busy: waiting }} disabled={disabled}
    onPress={() => { if (!disabled) (active ? onStop : onStart)(); }}
    style={styles.button}>
    {waiting ? <ActivityIndicator color="white" /> : <FontAwesome5 name="location-arrow" size={22} color="white" />}
    <Text style={styles.label}>{label}</Text>
  </TouchableOpacity>;
}

const styles = StyleSheet.create({
  button: { minHeight: 54, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#4CAF50',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  label: { color: 'white', fontSize: 18, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
});
