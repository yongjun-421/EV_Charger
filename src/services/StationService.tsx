import apiClient from '~/api/client';

export const StationService = {
  getStationDetails: async (stationId) => {
    return apiClient.get(`/stations/${stationId}`);
  },

  getBookmarkStatus: async (userId, stationId) => {
    return apiClient.get(`/bookmarks/${userId}/${stationId}`)
      .catch(error => {
        // Handle 404 specifically as "not bookmarked"
        if (error.response && error.response.status === 404) {
          return { data: null };
        }
        throw error;
      });
  },

  getReviews: async (stationId) => {
    return apiClient.get(`/reviews/${stationId}`);
  },

  addBookmark: async (stationId) => {
    return apiClient.post(`/bookmarks`, { station_id: stationId });
  },

  removeBookmark: async (bookmarkId) => {
    return apiClient.delete(`/bookmarks/${bookmarkId}`);
  },

  submitReport: async (stationId, reason, description) => {
    return apiClient.post('/reports', {
      station_id: stationId,
      reason,
      description
    });
  }
};