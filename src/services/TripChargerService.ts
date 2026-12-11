import apiClient from '../api/client';
import { getRoamingStations, type RoamingStation } from './RoamingService';

export type TripCharger = {
  id: string; source: 'local' | 'ocpi'; name: string; address: string; operator: string;
  latitude: number; longitude: number; simulated: boolean; stale: boolean;
  partnerStation?: RoamingStation;
};

export function searchTripChargers(chargers: TripCharger[], query: string): TripCharger[] {
  const normalize = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase().trim().replace(/\s+/g, ' ');
  const term = normalize(query);
  if (!term) return chargers;
  const exact = chargers.filter(charger => normalize(charger.name) === term);
  if (exact.length) return exact;
  return chargers.map((charger, index) => {
    const name = normalize(charger.name), operator = normalize(charger.operator), address = normalize(charger.address);
    const rank = name.startsWith(term) ? 0 : name.includes(term) ? 1 : operator.includes(term) ? 2 : address.includes(term) ? 3 : 4;
    return { charger, rank, index };
  }).filter(row => row.rank < 4).sort((a, b) => a.rank - b.rank || a.index - b.index).map(row => row.charger);
}

export async function getTripChargers(): Promise<{ chargers: TripCharger[]; warnings: string[] }> {
  const [local, partner] = await Promise.allSettled([
    apiClient.get('/stations').then(response => {
      if (!Array.isArray(response.data)) throw new Error('Invalid charger list');
      return response.data.map((row): TripCharger => {
        const coordinate = (value: unknown) => (typeof value === 'number' || typeof value === 'string' && value.trim()) ? Number(value) : NaN;
        const latitude = coordinate(row?.latitude), longitude = coordinate(row?.longitude);
        if (!row || !/^\d+$/.test(String(row.id)) || Number(row.id) <= 0
          || typeof row.name !== 'string' || !row.name.trim()
          || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
          throw new Error('Invalid charger location');
        }
        return { source: 'local', id: String(row.id), name: row.name, address: typeof row.address === 'string' ? row.address : '',
          operator: typeof row.operator === 'string' && row.operator.trim() ? row.operator : 'Local charger',
          latitude, longitude, simulated: false, stale: false };
      });
    }),
    getRoamingStations(),
  ]);
  if (local.status === 'rejected' && partner.status === 'rejected') {
    throw new Error('Could not load chargers. Check your connection and retry.');
  }
  const chargers: TripCharger[] = local.status === 'fulfilled' ? local.value : [];
  const warnings: string[] = [];
  if (local.status === 'rejected') warnings.push('Local chargers could not be loaded. Retry to check them.');
  if (partner.status === 'fulfilled') {
    warnings.push(...partner.value.warnings);
    chargers.push(...partner.value.data.map((station): TripCharger => ({
      source: 'ocpi', id: station.id, name: station.name, address: station.address, operator: station.operator,
      latitude: station.latitude, longitude: station.longitude, simulated: station.is_simulated, stale: station.stale,
      partnerStation: station,
    })));
  } else warnings.push('Provider chargers could not be loaded. Retry to check them.');
  return { chargers, warnings };
}
