import React, { type ReactNode } from 'react';
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';

export default function ChargerDetailsPage({ children, footer, onBack = () => router.push('/map/map'), refreshing = false, onRefresh }: {
  children: ReactNode; footer?: ReactNode; onBack?: () => void; refreshing?: boolean; onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: 'white' }} showsVerticalScrollIndicator={false}
    contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top, paddingBottom: Math.max(80, insets.bottom + 24) }}
    refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}>
    <View style={{ margin: 16, gap: 16 }}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back to map" onPress={onBack}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MaterialIcons name="arrow-back" size={24} color="#25632B" />
        <Text style={styles.provider}>Back to map</Text>
      </TouchableOpacity>
      {children}
    </View>
    {footer}
  </ScrollView>;
}
