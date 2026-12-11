import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import type { ChargingDashboardState } from '../viewModels/useChargingDashboard';

export default function ChargingDashboardCard({ summary, onViewSessions }: {
  summary: ChargingDashboardState; onViewSessions: () => void;
}) {
  const d = summary.data;
  const stats = [
    ['Total energy charged', d ? d.total_energy_kwh.toFixed(4) + ' kWh' : '—'],
    ['Pending payments', Number.isSafeInteger(d?.pending_payments) ? String(d!.pending_payments) : '—'],
    ['Completed sessions', d ? String(d.completed_sessions) : '—'],
    ['Charging cost', d?.total_cost != null ? 'MYR ' + d.total_cost.toFixed(2) : '—'],
  ];
  return <View className="w-full bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300">
    {summary.loading && <ActivityIndicator color="#4CAF50" style={{ marginBottom: 8 }} />}
    {!!summary.error && <Text className="text-amber-800 mb-3" accessibilityLiveRegion="polite">{summary.error}</Text>}
    <View className="flex-row flex-wrap justify-between">
      {stats.map(([label, value]) => <View key={label} className="w-[48%] mb-4">
        <Text className="font-bold">{label}</Text><Text className="font-bold text-[#4CAF50] text-2xl">{value}</Text>
      </View>)}
    </View>
    {d && <View style={{ gap: 6 }}>
      {!!d.simulated_sessions && <Text className="text-gray-500 text-xs">Includes {d.simulated_sessions} simulated sessions{d.simulated_cost !== null ? ' · MYR ' + d.simulated_cost.toFixed(2) + ' simulated cost' : ''}.</Text>}
      {!!d.pending_bills && <Text className="text-amber-800">{d.pending_bills} final bills pending. Their costs are not included yet.</Text>}
      {!!d.unavailable_bills && <Text className="text-amber-800">Cost unavailable for {d.unavailable_bills} older sessions.</Text>}
      {!!d.incomplete_sessions && <Text className="text-amber-800">Some older sessions have missing time or energy readings. Totals include available readings only.</Text>}
      {!!summary.billNotice && <Text className="text-amber-800">{summary.billNotice}</Text>}
    </View>}
    <TouchableOpacity accessibilityRole="button" onPress={onViewSessions} className="mt-1 py-2">
      <Text className="font-semibold text-[#25632B]">View Session History →</Text>
    </TouchableOpacity>
  </View>;
}
