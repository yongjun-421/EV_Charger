import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { RoamingStation } from '../../services/RoamingService';

type HomeBookmark = {
  id: number | string; source?: string; unavailable?: boolean;
  station?: { name?: string; operator?: string; available_chargers_count?: number; chargers?: unknown[] } | null;
  partner_station?: RoamingStation | null;
};

const BookmarkList = ({ bookmarks, navigateBookmarked }: {
  bookmarks: HomeBookmark[]; navigateBookmarked: (bookmark: HomeBookmark) => void;
}) => {
  if (!bookmarks || bookmarks.length === 0) {
    return (
      <View style={styles.empty}>
        <MaterialIcons name="favorite-border" size={28} color="#66926F" />
        <Text style={styles.emptyTitle}>Your favourite chargers, one tap away</Text>
        <Text style={styles.emptyText}>Save a charger on the map to see it here.</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {bookmarks.map(bookmark => {
        const partner = bookmark.source === 'ocpi';
        const station = partner ? bookmark.partner_station : bookmark.station;
        const name = station?.name || 'Saved charger';
        const disabled = !!bookmark.unavailable || !station;
        const connectors = bookmark.partner_station?.connectors ?? [];
        const total = partner ? connectors.length : bookmark.station?.chargers?.length;
        const available = partner ? connectors.filter(item => item.availability === 'available').length : bookmark.station?.available_chargers_count;
        const known = typeof total === 'number' && total > 0 && typeof available === 'number'
          && Number.isInteger(available) && available >= 0 && available <= total
          && !(partner && (bookmark.partner_station?.stale || connectors.some(item => item.availability === 'unknown')));
        const status = disabled ? 'Unavailable' : known ? `${available} / ${total} available` : 'Check availability';
        const statusColor = !disabled && known && Number(available) > 0 ? '#2D713D' : disabled ? '#78827B' : '#94641E';
        return <View key={`${bookmark.source ?? 'local'}:${bookmark.id}`} style={[styles.card, disabled && { opacity: 0.6 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={name}
          accessibilityHint="Open charger details"
          disabled={disabled} onPress={() => navigateBookmarked(bookmark)}
          android_ripple={{ color: '#EAF4EB' }} style={styles.cardContent}>
          <View style={styles.topRow}>
            <View style={styles.icon}><MaterialIcons name="ev-station" size={25} color="#2D713D" /></View>
            <View style={styles.details}>
              <Text style={styles.name} numberOfLines={2}>{name}</Text>
              <Text style={styles.provider} numberOfLines={1}>{station?.operator || (partner ? 'Partner charging network' : 'Local charging network')}</Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color="#7F9584" />
          </View>
          <View style={styles.bottomRow}>
            <View style={[styles.badge, partner && styles.partnerBadge]}>
              <Text style={[styles.badgeText, partner && styles.partnerBadgeText]}>{partner ? 'PARTNER' : 'LOCAL'}</Text>
            </View>
            <View style={styles.status}>
              <View style={[styles.dot, { backgroundColor: statusColor }]} />
              <Text style={[styles.statusText, { color: statusColor }]}>{status}</Text>
            </View>
          </View>
        </Pressable>
        </View>;
      })}
    </View>
  );
};

export default BookmarkList;

const styles = StyleSheet.create({
  list: { gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#8FAE97', borderRadius: 12, overflow: 'hidden' },
  cardContent: { padding: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#EAF4EB', alignItems: 'center', justifyContent: 'center' },
  details: { flex: 1, gap: 4 },
  name: { color: '#203529', fontSize: 17, lineHeight: 23, fontWeight: '700' },
  provider: { color: '#637268', fontSize: 12, lineHeight: 17 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    borderTopWidth: 1, borderTopColor: '#EEF2EF', paddingTop: 11, marginTop: 13, flexWrap: 'wrap' },
  badge: { backgroundColor: '#EDF5EE', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  partnerBadge: { backgroundColor: '#EFF3F7' },
  badgeText: { color: '#497553', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  partnerBadgeText: { color: '#61788B' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 12, fontWeight: '600' },
  empty: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE8E1', borderRadius: 18,
    padding: 24, alignItems: 'center', gap: 8 },
  emptyTitle: { color: '#34543E', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  emptyText: { color: '#748078', fontSize: 12, textAlign: 'center' },
});
