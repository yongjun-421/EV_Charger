import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, TouchableOpacity } from 'react-native';
import { Stack, router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueue } from '~/context/QueueContext';
import MapProviderDetails from '~/components/MapProviderDetails';

export default function QueueTurn() {
  const { ticket, deadline, error } = useQueue();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (focused && !ticket) router.replace('/(tabs)');
  }, [focused, ticket?.id]);
  useEffect(() => {
    if (!focused || !deadline) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [focused, deadline]);
  if (!ticket) return null;
  const seconds = deadline ? Math.max(0, Math.min(120, Math.ceil((deadline - now) / 1000))) : 0;
  const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const urgent = deadline && seconds <= 30;
  return <View style={{ flex: 1, backgroundColor: 'white', paddingTop: insets.top }}>
    <Stack.Screen options={{ headerShown: false }} />
    <View style={{ padding: 18, gap: 6, backgroundColor: urgent ? '#FFF0EB' : '#E9F7EC' }}>
      <Text style={{ fontWeight: '600', color: '#23412D' }}>{ticket.station.name} · {ticket.label}</Text>
      <Text style={{ fontSize: 24, fontWeight: 'bold', color: urgent ? '#A42819' : '#166034' }}>
        {deadline ? (seconds ? 'Your turn · ' + clock : 'Checking turn…') : 'First in line'}
      </Text>
      <Text>{deadline ? 'Start charging within two minutes or your turn will expire.' :
        'This bay is still in use. Your two minutes start when it becomes free.'}</Text>
      {!!error && <Text style={{ color: '#92400E' }}>{error}</Text>}
      <TouchableOpacity accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={{ paddingVertical: 6 }}>
        <Text style={{ color: '#225F32', fontWeight: '600' }}>Back to Home</Text>
      </TouchableOpacity>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, padding: 18, paddingBottom: insets.bottom + 36 }}>
      {(!deadline || seconds > 0) && <MapProviderDetails key={ticket.id} station={ticket.station}
        queueTicketId={ticket.id} initialConnectorId={ticket.connector_id} onRefresh={async () => {}} />}
    </ScrollView>
  </View>;
}
