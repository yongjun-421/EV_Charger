import apiClient from '~/api/client';
import { parseStations } from './RoamingService';

export const BookmarkService = {
    getBookmarks: async () => {
        return apiClient.get('/bookmarks');
    },
    partnerStatus: (id: string) => apiClient.get(`/bookmarks/ocpi/${encodeURIComponent(id)}`),
    addPartner: (id: string) => apiClient.post('/bookmarks', { ocpi_location_id: id }),
    remove: (id: number) => apiClient.delete(`/bookmarks/${id}`),
    destination: (bookmark: any) => {
        if (!bookmark || bookmark.unavailable) return null;
        if (bookmark.source === 'ocpi') {
            try {
                const station = parseStations({ data: [bookmark.partner_station], warnings: [] }).data[0];
                return { pathname: '/partnerCharger', params: { station: JSON.stringify(station), connectorId: '' } };
            } catch { return null; }
        }
        return bookmark.station?.id ? { pathname: '/station', params: { stationId: bookmark.station.id } } : null;
    },
};
