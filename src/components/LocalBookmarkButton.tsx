import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useLocalBookmark } from '../viewModels/useLocalBookmark';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';

export default function LocalBookmarkButton({ stationId }: { stationId: number }) {
  const { user, token } = useAuth();
  const vm = useLocalBookmark(String(stationId), user?.id == null ? null : Number(user.id), user && token ? token : null, useIsFocused());
  const disabled = !vm.signedIn || vm.loading || vm.saving || !!vm.error;
  return <View style={{ gap: 8 }}>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: vm.id !== null, disabled, busy: vm.loading || vm.saving }}
      disabled={disabled} onPress={() => void vm.toggle()}
      style={[{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 12 }, disabled && { opacity: 0.5 }]}>
      <MaterialIcons name={vm.id !== null ? 'favorite' : 'favorite-border'} size={24} color="#25632B" />
      <Text style={{ color: '#25632B', fontWeight: '600' }}>{!vm.signedIn ? 'Sign in to save this charger' : vm.loading ? 'Checking bookmark…'
        : vm.saving ? 'Saving…' : vm.id !== null ? 'Remove bookmark' : 'Save to bookmarks'}</Text>
    </TouchableOpacity>
    {!!vm.error && <>
      <Text style={styles.warning} accessibilityLiveRegion="polite">{vm.error}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={vm.refresh} style={styles.refresh}>
        <Text style={styles.provider}>Retry bookmark</Text>
      </TouchableOpacity>
    </>}
  </View>;
}
