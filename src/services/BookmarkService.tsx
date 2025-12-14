import apiClient from '~/api/client';

export const BookmarkService = {
    getBookmarks: async () => {
        return apiClient.get('/bookmarks');
    }
};