import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';

export type ReservationTimeField = 'date' | 'start' | 'end';

export default function ReservationTimeFields({ date, start, end, disabled, onSelect }: {
  date: Date; start: Date | null; end: Date | null; disabled?: boolean;
  onSelect: (field: ReservationTimeField) => void;
}) {
  return <>
    <Text style={styles.heading}>Booking time</Text>
    {(['date', 'start', 'end'] as const).map(field => <TouchableOpacity key={field}
      accessibilityRole="button" accessibilityLabel={field === 'date' ? 'Date' : field === 'start' ? 'Start time' : 'End time'}
      disabled={disabled} onPress={() => onSelect(field)} style={styles.option}>
      <MaterialIcons name={field === 'date' ? 'date-range' : 'schedule'} size={22} color="#25632B" />
      <View style={styles.optionContent}>
        <Text style={styles.secondary}>{field === 'date' ? 'Date' : field === 'start' ? 'Start time' : 'End time'}</Text>
        <Text style={styles.provider}>{field === 'date' ? date.toLocaleDateString()
          : (field === 'start' ? start : end)?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '--:--'}</Text>
      </View>
    </TouchableOpacity>)}
  </>;
}
