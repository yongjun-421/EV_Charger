import React from 'react';
import { Marker } from 'react-native-maps';
import { distanceMetres, type RoutePoint } from '../models/RouteProgress';
import { CHARGING_RADIUS_METRES } from '../models/ChargingProximity';

export default function ChargerMapMarker({ coordinate, title, description, onPress, partner = false, userLocation }: {
  coordinate: RoutePoint; title: string; description?: string; onPress?: () => void;
  partner?: boolean; userLocation?: RoutePoint | null;
}) {
  const nearby = userLocation && distanceMetres(coordinate, userLocation) <= CHARGING_RADIUS_METRES;
  const pinColor = nearby ? '#DC2626' : partner ? '#16A34A' : '#2563EB';
  return <Marker coordinate={coordinate} title={title} description={description} onPress={onPress}
    pinColor={pinColor} tracksViewChanges={false} zIndex={nearby ? 120 : partner ? 110 : 5} />;
}
