import apiClient from '../api/client';
import { parseStations, type RoamingStation } from './RoamingService';

export type PartnerReservation = {
  id: string; location_id: string; connector_id: string; station: RoamingStation; connector: string;
  starts_at: string; ends_at: string; status: 'scheduled' | 'active' | 'finished' | 'cancelled';
  is_simulated: true; can_cancel: boolean; can_edit: boolean;
  vehicle_id?: number | null; vehicle?: string | null; license_plate?: string | null;
};
function parse(value: any): PartnerReservation {
  const uuid = (id: unknown) => typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
  if (!value || !uuid(value.id) || !uuid(value.location_id) || !/^[a-f0-9]{64}$/.test(value.connector_id)
    || !['scheduled','active','finished','cancelled'].includes(value.status) || value.is_simulated !== true
    || typeof value.can_cancel !== 'boolean' || typeof value.can_edit !== 'boolean' || typeof value.connector !== 'string'
    || typeof value.starts_at !== 'string' || typeof value.ends_at !== 'string'
    || !Number.isFinite(Date.parse(value.starts_at)) || !Number.isFinite(Date.parse(value.ends_at))
    || Date.parse(value.ends_at) <= Date.parse(value.starts_at)
    || !(value.vehicle_id == null || (Number.isSafeInteger(value.vehicle_id) && value.vehicle_id > 0))
    || ![value.vehicle,value.license_plate].every(text => text == null || (typeof text === 'string' && !!text.trim()))) throw new Error('Invalid reservation response');
  const station = parseStations({ data: [value.station], warnings: [] }).data[0];
  if (station.id !== value.location_id || !station.is_simulated) throw new Error('Invalid reservation response');
  return { ...value, station };
}
export const PartnerReservationService = {
  list: async (page = 1) => {
    const response = await apiClient.get('/roaming/reservations', { params: { page } });
    if (!Array.isArray(response.data?.data) || typeof response.data.has_more !== 'boolean') throw new Error('Invalid reservation response');
    return { rows: response.data.data.map(parse), hasMore: response.data.has_more };
  },
  get: async (id: string) => {
    const response = await apiClient.get(`/roaming/reservations/${encodeURIComponent(id)}`);
    const booking = parse(response.data?.data);
    if (booking.id !== id) throw new Error('Invalid reservation response');
    return booking;
  },
  save: async (data: { location_id?: string; connector_id?: string; vehicle_id?: number; starts_at: string; ends_at: string }, id?: string) => {
    const response = id ? await apiClient.put(`/roaming/reservations/${encodeURIComponent(id)}`,data)
      : await apiClient.post('/roaming/reservations',data);
    const booking = parse(response.data?.data);
    if ((id && booking.id !== id) || (data.location_id && booking.location_id !== data.location_id)
      || (data.connector_id && booking.connector_id !== data.connector_id)
      || (data.vehicle_id && booking.vehicle_id !== data.vehicle_id)) throw new Error('Invalid reservation response');
    return booking;
  },
  cancel: async (id: string) => {
    const response = await apiClient.post(`/roaming/reservations/${encodeURIComponent(id)}/cancel`);
    const booking = parse(response.data?.data);
    if (booking.id !== id || booking.status !== 'cancelled') throw new Error('Invalid reservation response');
    return booking;
  },
};
export function reservationError(reason: any): string {
  const status = reason?.response?.status;
  if (status === 401 || status === 403) return 'Please sign in with a member account.';
  if (status === 404) return 'This booking or charger is no longer available.';
  if (status === 409 || status === 422) {
    const errors = reason.response.data?.errors;
    return (errors && Object.values(errors).flat().find(value => typeof value === 'string'))
      || reason.response.data?.message || 'This time cannot be booked. Choose another time.';
  }
  if (status === 429) return 'Please wait a minute before trying again.';
  return 'Could not confirm the booking change. Check your connection and refresh your reservations before trying again.';
}
