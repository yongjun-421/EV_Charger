import apiClient from '../api/client';
export async function getReservationAvailability(locationId: string, source: 'ocpi' | 'local' = 'ocpi'): Promise<string[]> {
  const response = await apiClient.get(source === 'ocpi' ? '/roaming/reservations/availability' : '/reservations/availability',
    { params: source === 'ocpi' ? { location_id: locationId } : { station_id: locationId } });
  const data = response.data?.data;
  const valid = source === 'ocpi' ? /^[a-f0-9]{64}$/ : /^[1-9]\d*$/;
  if (!data || data.location_id !== locationId || !Array.isArray(data.reserved_connector_ids)
    || !data.reserved_connector_ids.every((id: unknown) => typeof id === 'string' && valid.test(id))
    || new Set(data.reserved_connector_ids).size !== data.reserved_connector_ids.length) throw Error('Invalid reservation availability');
  return data.reserved_connector_ids;
}
