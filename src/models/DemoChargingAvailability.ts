import type { TariffLocation } from './TariffModel';
type Connector = TariffLocation['connectors'][number];

export function bayStatus(c: Connector): string {
  const waiting = (c.waiting_count ?? 0) + ' waiting';
  if (c.turn_active) return (c.turn_mine ? 'Your turn' : 'Another driver’s countdown is active') + ' · ' + waiting;
  if (c.availability === 'occupied') return (c.charging_mine ? 'You are charging' : 'In use by another driver') + ' · ' + waiting;
  if (c.booking) return c.booking.mine ? 'Reserved by you' : 'Reserved by another driver';
  if (c.waiting_count) return 'Queue active · ' + waiting;
  return c.availability === 'available' ? 'Available' : c.availability;
}

export function demoStartBlockReason(location: TariffLocation | null, connector?: Connector): string | null {
  if (!location) return 'Waiting for station information.';
  if (!location.is_simulated) return 'Demo charging is only available at simulated stations.';
  if (location.stale) return 'Provider information is out of date. Tap Refresh provider information to check again.';
  if (!connector) return 'Select a connector to start charging.';
  if (!connector.turn_mine && (connector.turn_active || (connector.waiting_count && connector.availability === 'available'))) return 'This bay is held for the next driver.';
  if (connector.availability === 'occupied') return 'This connector is already in use. Select an available connector or open the charging session to check your charging.';
  if (connector.availability !== 'available') return 'This connector is unavailable. Select a connector marked available.';
  if (connector.pricing_warning || !connector.tariffs.some(t => t.status === 'active')) return 'Current prices are unavailable for this connector. Refresh provider information or select another connector.';
  return null;
}
export function preferredConnectorId(location: TariffLocation, previous: string): string {
  if (location.connectors.some(c => c.id === previous)) return previous;
  return (location.connectors.find(c => c.availability === 'available' && !c.pricing_warning && c.tariffs.some(t => t.status === 'active'))
    ?? location.connectors[0])?.id ?? '';
}
