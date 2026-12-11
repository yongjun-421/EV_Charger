import { Redirect } from 'expo-router';

// Keep previously saved links working; station browsing now belongs on the map.
export default function RoamingStations() {
  return <Redirect href="/map/map" />;
}
