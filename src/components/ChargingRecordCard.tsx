import React from 'react';
import { Text, View } from 'react-native';
import { ChargingRecord, formatChargingDuration } from '../services/ChargingRecordsService';

export default function ChargingRecordCard({ item }: { item: ChargingRecord }) {
  return <View className="bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100">
    <View className="flex-row flex-wrap items-center justify-between mb-2" style={{ gap: 8 }}>
      <Text className="text-[#25632B] font-semibold">{item.is_simulated ? 'Simulated' : 'Charging session'}</Text>
      {item.payment_status === 'paid' && <Text className="rounded-full bg-green-100 px-3 py-1 font-semibold text-green-800">Paid</Text>}
      {item.payment_status === 'unpaid' && <Text className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-900">Unpaid</Text>}
      {item.payment_status == null && <Text className="text-gray-500">Payment status unavailable</Text>}
    </View>
    <Text className="text-lg font-bold text-gray-900">{item.station}</Text>
    <Text className="text-gray-600 mt-1">{item.provider}</Text><Text className="text-gray-600 mt-1">{item.connector}</Text>
    {!!item.vehicle && <Text className="text-gray-600 mt-1">{item.vehicle} {item.license_plate}</Text>}
    <Text className="text-gray-500 mt-2">Started: {item.started_at ? new Date(item.started_at).toLocaleString() : 'Unavailable'}</Text>
    <Text className="text-gray-500">Ended: {item.ended_at ? new Date(item.ended_at).toLocaleString() : 'Unavailable'}</Text>
    <View className="flex-row flex-wrap justify-between mt-3" style={{ gap: 8 }}>
      <View><Text className="text-gray-500">Duration</Text><Text className="font-semibold text-[#25632B]">{item.duration_seconds === null ? '—' : formatChargingDuration(item.duration_seconds)}</Text></View>
      <View><Text className="text-gray-500">Energy</Text><Text className="font-semibold text-[#25632B]">{item.kwh === null ? '—' : `${item.kwh.toFixed(4)} kWh`}</Text></View>
    </View>
    <Text className="mt-3 text-gray-500">Final cost</Text>
    {item.bill.status === 'ready' ? <Text className="text-green-600 text-2xl font-bold">MYR {item.bill.total.toFixed(2)}</Text>
      : <Text className="text-amber-800">{item.bill.status === 'pending' ? 'Final bill pending' : 'Final cost unavailable'}</Text>}
    {item.is_simulated && <Text className="text-gray-500 text-xs mt-2">Demo payments use no real money</Text>}
  </View>;
}
