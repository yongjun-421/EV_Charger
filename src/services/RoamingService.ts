import apiClient from '../api/client';

export interface RoamingStation {
  id: string; name: string; operator: string; address: string;
  latitude: number; longitude: number;
  connectors: { standard: string; power_kw: number | null; availability: string }[];
  is_simulated: boolean; stale: boolean; synced_at: string | null; warning: string | null;
}

export function parseStations(value: unknown): { data: RoamingStation[]; warnings: string[] } {
  const root = value as { data?: unknown; warnings?: unknown };
  const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
  if (!root || !Array.isArray(root.data) || !Array.isArray(root.warnings) || !root.warnings.every(text)) throw new Error('Invalid station response');
  const data = root.data.map((row: RoamingStation) => {
    if (!row || ![row.id, row.name, row.operator, row.address].every(text)
      || typeof row.latitude !== 'number' || !Number.isFinite(row.latitude) || Math.abs(row.latitude) > 90
      || typeof row.longitude !== 'number' || !Number.isFinite(row.longitude) || Math.abs(row.longitude) > 180
      || !Array.isArray(row.connectors) || !row.connectors.every(c => c && text(c.standard)
        && (c.power_kw === null || (typeof c.power_kw === 'number' && Number.isFinite(c.power_kw) && c.power_kw >= 0))
        && ['available', 'occupied', 'unavailable', 'unknown'].includes(c.availability))
      || typeof row.is_simulated !== 'boolean' || typeof row.stale !== 'boolean'
      || !(row.warning === null || text(row.warning))
      || !(row.synced_at === null || (text(row.synced_at) && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(row.synced_at) && Number.isFinite(Date.parse(row.synced_at))))) {
      throw new Error('Invalid station response');
    }
    return row;
  });
  if (new Set(data.map(row => row.id)).size !== data.length) throw new Error('Invalid station response');
  return { data, warnings: root.warnings as string[] };
}

export function filterRoamingStations(stations: RoamingStation[], filters: {
  available: boolean; maxPower: number; connector: string; minRating: number;
}): RoamingStation[] {
  // Partner locations have no local reviews. Never invent a rating or match by station name.
  if (filters.minRating > 0) return [];
  const standard = filters.connector === 'CCS/SAE' ? 'CCS2' : filters.connector;
  return stations.filter(s => s.connectors.some(c =>
    (!filters.available || c.availability === 'available')
    && (standard === 'All' || c.standard === standard)
    && (c.power_kw !== null && c.power_kw <= filters.maxPower)));
}

export async function getRoamingStations() {
  const response = await apiClient.get('/roaming/locations');
  return parseStations(response.data);
}

class ProviderRefreshError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderRefreshError';
    Object.setPrototypeOf(this, ProviderRefreshError.prototype);
  }
}

export async function refreshRoamingCatalog(): Promise<string> {
  const response = await apiClient.post('/roaming/refresh', {}, { timeout: 45000 });
  const result = response.data?.data;
  if (typeof response.data?.message !== 'string' || !Number.isInteger(result?.refreshed) || result.refreshed < 0
    || !Number.isInteger(result?.failed) || result.failed < 0) {
    throw new ProviderRefreshError('Could not verify the provider refresh. Please try again.');
  }
  if (result.refreshed === 0) {
    throw new ProviderRefreshError(result.failed > 0
      ? 'Could not refresh the simulated provider. Check that the local OCPI simulator is running, then retry.'
      : 'No simulated charging provider is configured.');
  }
  return response.data.message;
}

export function roamingError(error: unknown): string {
  if (error instanceof ProviderRefreshError) return error.message;
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 429) return 'Please wait a minute before refreshing again.';
  return 'Could not load partner information. Check your connection and try again.';
}
