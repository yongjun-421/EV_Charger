import apiClient from '~/api/client';

export const FAQService = {
    getFAQs: async () => {
        return apiClient.get('/faqs');
    }
};