import apiClient from '../api/client';
import { distanceMetres, type RoutePoint } from '../models/RouteProgress';
import { getRoamingStations, type RoamingStation } from './RoamingService';

type ChargerSummary = { id: string; name: string; address: string; distance: number };
export type ArrivalCharger = ChargerSummary & (
  { source: 'local' } | { source: 'ocpi'; station: RoamingStation }
);

export function arrivalPoint(latitude: unknown, longitude: unknown): RoutePoint | null {
  const number = (value: unknown) => typeof value === 'number' || (typeof value === 'string' && value.trim())
    ? Number(value) : NaN;
  const lat = number(latitude), lng = number(longitude);
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
    ? { latitude: lat, longitude: lng } : null;
}

export async function getArrivalChargers(point: RoutePoint): Promise<{ rows: ArrivalCharger[]; warnings: string[] }> {
  const [local, partner] = await Promise.allSettled([
    apiClient.get('/stations').then(response => {
      if (!Array.isArray(response.data)) throw new Error('Invalid station response');
      return response.data.map((row): ArrivalCharger => {
        const position = arrivalPoint(row?.latitude, row?.longitude);
        if (!position || !/^\d+$/.test(String(row.id)) || Number(row.id) <= 0
          || typeof row.name !== 'string' || !row.name.trim()) throw new Error('Invalid station response');
        return { source: 'local', id: String(row.id), name: row.name,
          address: typeof row.address === 'string' ? row.address : '', distance: distanceMetres(point, position) };
      });
    }),
    getRoamingStations(),
  ]);
  if (local.status === 'rejected' && partner.status === 'rejected') {
    throw new Error('Could not load nearby chargers. Check your connection and try again.');
  }
  const warnings: string[] = [];
  const rows: ArrivalCharger[] = local.status === 'fulfilled' ? local.value : [];
  if (local.status === 'rejected') warnings.push('Local chargers could not be loaded. Retry to check them.');
  if (partner.status === 'fulfilled') {
    warnings.push(...partner.value.warnings);
    rows.push(...partner.value.data.map((station): ArrivalCharger => ({ source: 'ocpi',
      id: station.id, name: station.name, address: station.address,
      distance: distanceMetres(point, station), station })));
  } else warnings.push('Partner chargers could not be loaded. Retry to check them.');
  return { rows: rows.filter(row => row.distance <= 2000).sort((a, b) => a.distance - b.distance), warnings };
}
