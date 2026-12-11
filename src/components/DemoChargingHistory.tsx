import React from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useDemoHistory } from '../viewModels/useDemoHistory';
import { formatDemoDuration } from '../services/DemoDashboardService';

export default function DemoChargingHistory() {
  const { user, token } = useAuth();
  const focused = useIsFocused();
  const vm = useDemoHistory(user && token ? token : null, focused);
  return <FlatList data={vm.rows} keyExtractor={s => s.id} contentContainerStyle={{ padding: 16, flexGrow: 1 }}
    refreshControl={<RefreshControl refreshing={vm.loading && vm.rows.length > 0} onRefresh={vm.refresh} />}
    ListHeaderComponent={<View style={{ gap: 10, marginBottom: 12 }}>
      <Text className="text-gray-600">Completed demo charging · No payment taken</Text>
      {!!vm.error && <Text accessibilityLiveRegion="polite" className="text-amber-800">{vm.error}</Text>}
    </View>}
    ListEmptyComponent={vm.loading ? <ActivityIndicator size="large" color="#4CAF50" /> : <View className="items-center mt-12">
      <Text className="text-gray-500">{vm.error ? 'History is currently unavailable.' : 'No completed demo charging sessions yet.'}</Text>
      <TouchableOpacity accessibilityRole="button" onPress={vm.refresh} className="p-3"><Text className="text-[#25632B] font-semibold">Refresh history</Text></TouchableOpacity>
    </View>}
    ListFooterComponent={vm.next ? <TouchableOpacity accessibilityRole="button" disabled={vm.loading || vm.loadingMore} onPress={() => void vm.loadMore()} className="p-4 items-center">
      {vm.loadingMore ? <ActivityIndicator color="#4CAF50" /> : <Text className="text-[#25632B] font-semibold">Load more sessions</Text>}
    </TouchableOpacity> : null}
    renderItem={({ item }) => <TouchableOpacity accessibilityRole="button" accessibilityLabel={`View demo session at ${item.station}`}
      onPress={() => router.push({ pathname: '/demoCheckout', params: { id: item.id } })}
      className="bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100">
      <View className="flex-row justify-between mb-2"><Text className="text-[#25632B] font-semibold">Demo session</Text><Text className="text-gray-500">Completed</Text></View>
      <Text className="text-lg font-bold text-gray-900">{item.station}</Text>
      <Text className="text-gray-600 mt-1">{item.provider}</Text>
      <Text className="text-gray-600 mt-1">{item.connector}</Text>
      <Text className="text-gray-500 mt-2">Started: {new Date(item.started_at!).toLocaleString()}</Text>
      <Text className="text-gray-500">Ended: {new Date(item.ended_at!).toLocaleString()}</Text>
      <View className="flex-row flex-wrap justify-between mt-3" style={{ gap: 8 }}>
        <View><Text className="text-gray-500">Duration</Text><Text className="font-semibold text-[#25632B]">{formatDemoDuration(item.duration_seconds)}</Text></View>
        <View><Text className="text-gray-500">Energy</Text><Text className="font-semibold text-[#25632B]">{item.kwh!.toFixed(4)} kWh</Text></View>
      </View>
      <Text className="mt-3 text-gray-500">Final demo cost</Text>
      {item.bill.status === 'ready' ? <Text className="text-green-600 text-2xl font-bold">MYR {item.bill.total.toFixed(2)}</Text>
        : <Text className="text-amber-800">{item.bill.status === 'pending' ? 'Bill not yet verified' : 'Unavailable — this older session has no saved billing prices'}</Text>}
      <Text className="mt-3 font-semibold text-[#25632B]">View session and bill →</Text>
    </TouchableOpacity>} />;
}
