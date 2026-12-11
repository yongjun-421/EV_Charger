import apiClient from '~/api/client';
import { syncDeviceToken, ensureNotificationPermissions } from '~/services/notificationService';

export const NotificationSettingService = {
  // Check permissions
  checkPermission: async () => {
    return await ensureNotificationPermissions();
  },

  // Handle Token Registration Logic
  syncDeviceToken,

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
