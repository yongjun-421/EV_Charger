import apiClient from '~/api/client';

export const ReservationService = {
    getReservations: async () => {
        return apiClient.get(`/reservations`);
    }
};