import React from 'react';
import { SafeAreaView } from 'react-native';
import { Stack } from 'expo-router';
import ChargingHistory from '~/components/ChargingHistory';

export default function SessionHistory() {
  return <SafeAreaView className="flex-1 bg-[#F5F5F5]">
    <Stack.Screen options={{ headerTitle: 'Session History', headerShadowVisible: false, headerStyle: { backgroundColor: '#F5F5F5' } }} />
    <ChargingHistory />
  </SafeAreaView>;
}
