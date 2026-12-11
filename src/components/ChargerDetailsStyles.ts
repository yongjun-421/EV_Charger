import { StyleSheet } from 'react-native';

export const chargerDetailsStyles = StyleSheet.create({
  content: { gap: 12 }, title: { fontSize: 22, fontWeight: '700', color: '#212121' },
  provider: { fontSize: 16, fontWeight: '600', color: '#25632B' },
  body: { color: '#424242', fontSize: 15, lineHeight: 22 },
  secondary: { color: '#555', fontSize: 13, lineHeight: 20 },
  warning: { color: '#8A4B00', backgroundColor: '#FFF6DD', padding: 10, borderRadius: 8, lineHeight: 21 },
  heading: { color: '#212121', fontSize: 16, fontWeight: '600' },
  refresh: { backgroundColor: '#E8F5E9', borderRadius: 10, padding: 12, alignItems: 'center' },
  selector: { gap: 8 },
  optionContent: { flex: 1, gap: 6 },
  option: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderColor: '#DDD', borderRadius: 10, padding: 12 },
  selected: { borderColor: '#388E3C', backgroundColor: '#E8F5E9' },
  rule: { gap: 8 }, rate: { gap: 4 },
});
