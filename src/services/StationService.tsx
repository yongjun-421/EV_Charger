import apiClient from '~/api/client';

export const StationService = {
  getStationDetails: async (stationId: string | number) => {
    return apiClient.get(`/stations/${stationId}`);
  },

  getBookmarkStatus: async (userId: number, stationId: string | number) => {
    return apiClient.get(`/bookmarks/${userId}/${stationId}`)
      .catch(error => {
        // Handle 404 specifically as "not bookmarked"
        if (error.response && error.response.status === 404) {
          return { data: null };
        }
        throw error;
      });
  },

  addBookmark: async (stationId: string | number) => {
    return apiClient.post(`/bookmarks`, { station_id: stationId });
  },

  removeBookmark: async (bookmarkId: number) => {
    return apiClient.delete(`/bookmarks/${bookmarkId}`);
  },

  submitReport: async (stationId: string | number, reason: string, description: string) => {
    return apiClient.post('/reports', {
      station_id: stationId,
      reason,
      description
    });
  }
};
