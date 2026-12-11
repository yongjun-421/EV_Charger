import apiClient from '../api/client';
import { parseStations, type RoamingStation } from './RoamingService';

export type ScannedCharger = { source: 'local'; chargerId: string }
  | { source: 'ocpi'; station: RoamingStation; connectorId: string | null };

export function cleanChargerCode(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Enter or scan a charger code.');
  const code = value.trim();
  if (!code || code.length > 512 || /[\x00-\x1f\x7f]/.test(code)) throw new Error('Enter or scan a valid charger code.');
  return code;
}

export async function resolveChargerCode(value: unknown, signal?: AbortSignal): Promise<ScannedCharger> {
  const code = cleanChargerCode(value);
  const response = await apiClient.post('/charging/resolve-code', { code }, { timeout: 15000, signal });
  const data = response.data?.data;
  if (data?.source === 'local' && typeof data.charger_id === 'string' && /^[1-9]\d{0,14}$/.test(data.charger_id)) {
    return { source: 'local', chargerId: data.charger_id };
  }
  if (data?.source === 'ocpi') {
    const station = parseStations({ data: [data.station], warnings: [] }).data[0];
    if (station.is_simulated && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(station.id)
      && (data.connector_id === null || typeof data.connector_id === 'string' && /^[0-9a-f]{64}$/.test(data.connector_id))) {
      return { source: 'ocpi', station, connectorId: data.connector_id };
    }
  }
  throw new Error('Invalid charger response');
}

export function chargerCodeError(reason: unknown): string {
  const error = reason as { response?: { status?: number }; message?: string };
  switch (error?.response?.status) {
    case 401: return 'Please sign in again before opening a charger.';
    case 403: return 'Please use a member account to open a charger.';
    case 404: return 'This charger or connector could not be found. Check the code or refresh partner information on the map.';
    case 422: return 'Use a local charger number or an FYP simulated charger QR code.';
    case 429: return 'Too many code checks. Wait a minute and try again.';
  }
  if (error?.message === 'Invalid charger response' || error?.message === 'Invalid station response') return 'Could not verify the charger information. Try again.';
  return 'Could not look up the charger. Check your connection and try again.';
}
