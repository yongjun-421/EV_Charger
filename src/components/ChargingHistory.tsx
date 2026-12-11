import React from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useChargingHistory } from '../viewModels/useChargingHistory';
import ChargingRecordCard from './ChargingRecordCard';

export default function ChargingHistory() {
  const { user, token } = useAuth();
  const focused = useIsFocused();
  const vm = useChargingHistory(user && token ? token : null, focused);
  return <FlatList data={vm.rows} keyExtractor={s => s.id} contentContainerStyle={{ padding: 16, flexGrow: 1 }}
    refreshControl={<RefreshControl refreshing={vm.loading && vm.rows.length > 0} onRefresh={vm.refresh} />}
    ListHeaderComponent={vm.error ? <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-3">{vm.error}</Text> : null}
    ListEmptyComponent={vm.loading ? <ActivityIndicator size="large" color="#4CAF50" /> : <View className="items-center mt-12">
      <Text className="text-gray-500">{vm.error ? 'History is currently unavailable.' : 'No completed charging sessions yet.'}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={vm.refresh} className="p-3"><Text className="text-[#25632B] font-semibold">Refresh history</Text></TouchableOpacity>
    </View>}
    ListFooterComponent={vm.next ? <TouchableOpacity accessibilityRole="button" disabled={vm.loading || vm.loadingMore} onPress={() => void vm.loadMore()} className="p-4 items-center">
      {vm.loadingMore ? <ActivityIndicator color="#4CAF50" /> : <Text className="text-[#25632B] font-semibold">Load more sessions</Text>}
    </TouchableOpacity> : null}
    renderItem={({ item }) => <View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View charging session at ${item.station}, ${item.payment_status ?? 'payment status unavailable'}`}
        onPress={() => item.source === 'ocpi' && item.is_simulated
          ? router.push({ pathname: '/demoCheckout', params: { id: item.session_id } })
          : router.push({ pathname: '/chargingRecord', params: { source: item.source, id: item.session_id } })}>
        <ChargingRecordCard item={item} />
      </TouchableOpacity>
      {item.source === 'local' && item.can_pay && (
        <TouchableOpacity accessibilityRole="button" className="mb-4 rounded-xl bg-[#25632B] p-3"
          onPress={() => router.push({ pathname: '/summary', params: { sessionId: item.session_id } })}>
          <Text className="text-center font-bold text-white">Continue to payment</Text>
        </TouchableOpacity>
      )}
    </View>} />;
}
