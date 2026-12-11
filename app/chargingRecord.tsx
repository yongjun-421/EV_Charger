import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '~/context/AuthContext';
import { ChargingRecord, getChargingRecord } from '~/services/ChargingRecordsService';
import ChargingRecordCard from '~/components/ChargingRecordCard';

export default function SavedChargingRecord() {
  const { id, source } = useLocalSearchParams<{ id?: string; source?: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<{ owner: string | null; record: ChargingRecord | null; loading: boolean; error: string }>({ owner: null, record: null, loading: true, error: '' });
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let alive = true;
    setState({ owner: token, record: null, loading: true, error: '' });
    if (!token || typeof id !== 'string' || typeof source !== 'string') {
      setState({ owner: token, record: null, loading: false, error: 'This charging record is unavailable.' });
      return;
    }
    getChargingRecord(source, id).then(record => {
      if (alive) setState({ owner: token, record, loading: false, error: '' });
    }).catch(() => {
      if (alive) setState({ owner: token, record: null, loading: false, error: 'Could not load this charging record. Please retry.' });
    });
    return () => { alive = false; };
  }, [id, source, token, revision]));
  const record = state.owner === token ? state.record : null;
  return <ScrollView className="flex-1 bg-[#F5F5F5]" contentContainerStyle={{ padding: 16 }}>
    <Stack.Screen options={{ title: 'Charging details' }} />
    {(state.loading || state.owner !== token) && <ActivityIndicator color="#4CAF50" />}
    {record && <ChargingRecordCard item={record} />}
    {record?.source === 'local' && record.can_pay && (
      <TouchableOpacity accessibilityRole="button" className="rounded-xl bg-[#4CAF50] p-4"
        onPress={() => router.push({ pathname: '/summary', params: { sessionId: record.session_id } })}>
        <Text className="text-center font-bold text-white">Continue to payment</Text>
      </TouchableOpacity>
    )}
    {state.owner === token && !!state.error && <Text className="text-amber-800">{state.error}</Text>}
    <TouchableOpacity accessibilityRole="button" onPress={() => setRevision(v => v + 1)} className="p-4"><Text className="text-[#25632B]">Refresh details</Text></TouchableOpacity>
  </ScrollView>;
}
