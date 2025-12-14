import apiClient from '~/api/client';
import { registerForPushNotificationsAsync, ensureNotificationPermissions } from '~/services/notificationService';
import { storeData, getData } from '~/utils/storage';

export const NotificationSettingService = {
  // Check permissions
  checkPermission: async () => {
    return await ensureNotificationPermissions();
  },

  // Handle Token Registration Logic
  syncDeviceToken: async (userId) => {
    try {
      const token = await registerForPushNotificationsAsync();
      const storedToken = await getData('device_token');

      // Only update server if token is new or changed
      if (token && token !== storedToken) {
        await apiClient.post('/store-device-token', {
          member_id: userId,
          device_token: token,
        });
        await storeData('device_token', token);
        console.log('Push notification token registered successfully!');
      } else {
        console.log("Token is up to date. No server call needed.");
      }
    } catch (error) {
      console.log('Failed to register push notification token:', error);
    }
  },

  // Fetch Settings
  getSettings: async () => {
    return apiClient.get(`/notification-settings`);
  },

  // Update Settings
  updateSettings: async (settings) => {
    // Construct payload explicitly to ensure safety
    const payload = {
      allow_all: settings.allow_all,
      account_updates: settings.account_updates,
      charging_updates: settings.charging_updates,
      reservation_updates: settings.reservation_updates,
    };
    return apiClient.put(`/notification-settings`, payload);
  }
};