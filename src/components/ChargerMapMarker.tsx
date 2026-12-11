import React from 'react';
import { Marker } from 'react-native-maps';
import type { RoutePoint } from '../models/RouteProgress';

export default function ChargerMapMarker({ coordinate, title, description, onPress }: {
  coordinate: RoutePoint; title: string; description?: string; onPress?: () => void;
}) {
  return <Marker coordinate={coordinate} title={title} description={description} onPress={onPress}
    pinColor="#2563EB" tracksViewChanges={false} zIndex={5} />;
}
