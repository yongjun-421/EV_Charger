import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

type Props = {
  current: string; target: string; onCurrentChange: (value: string) => void; onTargetChange: (value: string) => void;
  disabled?: boolean;
};
export default function ChargingBatteryFields({ current, target, onCurrentChange, onTargetChange, disabled = false }: Props) {
  return <View style={styles.fields}>
    {[
      { label: 'Current battery level (%)', value: current, placeholder: 'e.g. 50', change: onCurrentChange },
      { label: 'Target battery level (%)', value: target, placeholder: 'e.g. 80', change: onTargetChange },
    ].map(field => <View key={field.label} style={styles.field}>
      <Text style={styles.label}>{field.label}</Text>
      <TextInput accessibilityLabel={field.label} keyboardType="number-pad" inputMode="numeric" maxLength={3}
        editable={!disabled} value={field.value} placeholder={field.placeholder} placeholderTextColor="#89938B"
        onChangeText={value => { if (/^\d*$/.test(value)) field.change(value); }} style={styles.input} />
    </View>)}
    <Text style={styles.hint}>Enter whole percentages. Charging stops automatically at your target.</Text>
  </View>;
}
const styles = StyleSheet.create({
  fields: { gap: 12, marginVertical: 8 }, field: { gap: 7 },
  label: { fontSize: 16, fontWeight: '600', color: '#263C29' },
  input: { borderWidth: 1, borderColor: '#C7D7CA', backgroundColor: 'white', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 12, fontSize: 22, color: '#25632B', minHeight: 54 },
  hint: { color: '#657268', fontSize: 12, lineHeight: 18 },
});
