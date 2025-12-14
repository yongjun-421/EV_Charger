import apiClient from '~/api/client';

export const ResetAuthService = {
    requestOTP: async (email) => {
        return apiClient.post('/auth/forgot-password', { email });
    },

    resetPassword: async (email, otp, password) => {
        return apiClient.post('/auth/reset-password', {
            email,
            otp,
            password,
        });
    }
};