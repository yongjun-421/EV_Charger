import React from 'react';
import { View, Text } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { formatTravelTime, formatTurnDistance, type UpcomingTurn } from '../models/NavigationGuidance';

type Props = { navigation: { active: boolean; arrived: boolean; atCharger: boolean; offRoute: boolean;
  rerouting: boolean; loading: boolean; error: string; remainingSeconds: number | null; upcomingTurn: UpcomingTurn | null;
  facingHint?: string | null };
  chargingStop?: boolean };

export default function NavigationGuidanceCard({ navigation, chargingStop = false }: Props) {
  if (!navigation.active || navigation.arrived || navigation.atCharger || navigation.offRoute
    || navigation.rerouting || navigation.loading || navigation.error) return null;
  const turn = navigation.upcomingTurn;
  return <View className="rounded-xl bg-blue-50 border border-blue-100 p-4 mb-3">
    {!!navigation.facingHint && <Text accessibilityLiveRegion="polite" className="text-blue-800 font-semibold mb-2">{navigation.facingHint}</Text>}
    {turn ? <View className="flex-row items-center mb-2">
      <MaterialIcons name={turn.icon} size={36} color="#1D4ED8" />
      <View className="flex-1 ml-3">
        <Text className="text-lg font-bold text-blue-800">{formatTurnDistance(turn.distance)}</Text>
        <Text className="text-base text-gray-900">{turn.instruction}</Text>
      </View>
    </View> : <Text className="text-gray-700 mb-2">Turn instructions unavailable. Follow the blue route.</Text>}
    {navigation.remainingSeconds != null && Number.isFinite(navigation.remainingSeconds) && <>
      <Text className="text-base font-semibold text-gray-900">About {formatTravelTime(navigation.remainingSeconds)} to {chargingStop ? 'charging stop' : 'destination'}</Text>
      <Text className="text-xs text-gray-600 mt-1">Estimated driving time · traffic may change · excludes charging time</Text>
    </>}
  </View>;
}
