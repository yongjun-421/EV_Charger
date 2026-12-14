import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useQueue } from '../context/QueueContext';

export default function ChargingQueueCard() {
  const { ticket, busy, error, deadline, open, leave } = useQueue();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  if (!ticket) return error ? <Text className="text-amber-800 mb-3">{error}</Text> : null;
  const seconds = deadline ? Math.min(120, Math.max(0, Math.ceil((deadline - now) / 1000))) : 0;
  const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return <View className="bg-green-50 rounded-2xl border border-green-200 p-4 mb-4" style={{ gap: 9 }}>
    <Text className="text-lg font-bold">Charging queue</Text>
    <Text>{ticket.station.name} · {ticket.label}</Text>
    <Text className="font-semibold text-[#25632B]">Position {ticket.position} of {ticket.count}</Text>
    {deadline ? <>
      <Text className="text-xl font-bold">{seconds ? 'Your turn · ' + clock : 'Checking next turn…'}</Text>
      <Text>Start charging before the timer ends to claim this bay.</Text>
      <TouchableOpacity accessibilityRole="button" disabled={!seconds || busy} onPress={open} className="bg-[#25632B] rounded-xl p-3">
        <Text className="text-center text-white font-bold">Open charger</Text>
      </TouchableOpacity>
    </> : ticket.position === 1 ? <>
      <Text>This bay is still in use. Your two minutes start when it becomes free.</Text>
      <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={open} className="py-2">
        <Text className="font-semibold text-[#25632B]">Prepare charging</Text>
      </TouchableOpacity>
    </> : <Text>Keep the app open for your turn alert. You’ll have two minutes to start charging.</Text>}
    {!!error && <Text className="text-amber-800">{error}</Text>}
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={leave} className="py-2">
      <Text className="font-semibold text-red-800">{busy ? 'Updating…' : 'Leave queue'}</Text>
    </TouchableOpacity>
  </View>;
}
