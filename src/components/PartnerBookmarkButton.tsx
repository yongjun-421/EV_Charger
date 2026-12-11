import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { usePartnerBookmark } from '../viewModels/usePartnerBookmark';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';

export default function PartnerBookmarkButton({ locationId, appearance = 'icon' }: { locationId: string; appearance?: 'icon' | 'button' }) {
  const { user, token } = useAuth();
  const vm = usePartnerBookmark(locationId, user && token ? token : null, useIsFocused());
  return <View style={{ gap: 8 }}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: !!vm.id, busy: vm.saving }}
      disabled={!vm.signedIn || vm.loading || vm.saving || !!vm.error} onPress={vm.toggle}
      style={appearance === 'button' ? styles.refresh : { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 12 }}>
      {appearance !== 'button' && <MaterialIcons name={vm.id ? 'favorite' : 'favorite-border'} size={24} color="#25632B" />}
      <Text style={appearance === 'button' ? styles.provider : { color: '#25632B', fontWeight: '600' }}>{!vm.signedIn ? 'Sign in to save this charger'
        : vm.loading ? 'Checking bookmark…' : vm.saving ? 'Saving…' : vm.id ? 'Remove bookmark' : 'Save to bookmarks'}</Text>
    </TouchableOpacity>
    {!!vm.error && <><Text style={{ color: '#8A4B00' }}>{vm.error}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={vm.refresh}><Text>Retry bookmark</Text></TouchableOpacity></>}
  </View>;
}
