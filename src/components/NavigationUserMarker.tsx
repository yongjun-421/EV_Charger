import React from 'react';
import { Marker } from 'react-native-maps';
import { routeBearing, validHeading } from '../models/NavigationHeading';
import type { RoutePoint } from '../models/RouteProgress';

export default function NavigationUserMarker({ coordinate, heading, active, path, offRoute = false }: {
  coordinate: RoutePoint; heading: number | null; active: boolean; path: RoutePoint[]; offRoute?: boolean;
}) {
  const measured = validHeading(heading) ? heading % 360 : null;
  const direction = measured ?? (active && !offRoute ? routeBearing(path, coordinate) : null);
  const arrow = direction !== null;
  return <Marker key={arrow ? 'navigation-arrow' : 'position-dot'} coordinate={coordinate}
    title={measured === null && arrow ? 'Your location · route direction' : 'Your location'}
    image={arrow ? require('../../assets/navigation-arrow.png') : require('../../assets/gps-position.png')}
    flat rotation={direction ?? 0} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} zIndex={100} />;
}
