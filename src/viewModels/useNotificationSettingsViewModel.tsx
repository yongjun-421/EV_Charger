import { useState, useEffect, useCallback } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '~/context/AuthContext';
import { NotificationSettingService } from '../services/NotificationSettingService';

export const useNotificationSettingsViewModel = () => {
  const { user, token } = useAuth();
  const isFocused = useIsFocused();

  // State
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [settings, setSettings] = useState({
    allow_all: false,
    account_updates: false,
    charging_updates: false,
    reservation_updates: false
  });
  const [hasNotiPermission, setHasNotiPermission] = useState(false);

  // Initialize Data
  const fetchData = useCallback(async () => {
    if (!user || !token) return;

    setIsLoading(true);
    setError(null);

    try {
      const hasPermission = await NotificationSettingService.checkPermission();
      setHasNotiPermission(hasPermission);

      if (!hasPermission) {
        setIsLoading(false);
        return;
      }

      await NotificationSettingService.syncDeviceToken(user.id, token);
      
      const response = await NotificationSettingService.getSettings();
      if (response && response.data) {
        setSettings(response.data);
      }

    } catch (e) {
      console.error(e);
      setError('Failed to load notification settings.');
    } finally {
      setTimeout(() => { setIsLoading(false); }, 700);
    }
  }, [user, token]);

  useEffect(() => {
    if (isFocused) {
      fetchData();
    }
  }, [isFocused, fetchData]);

  const requestPermission = async () => {
    const result = await NotificationSettingService.checkPermission();
    setHasNotiPermission(result);
    if(result) fetchData(); 
  };

  const handleToggle = (key) => {
    const newSettings = { ...settings, [key]: !settings[key] };
    setSettings(newSettings);

    NotificationSettingService.updateSettings(newSettings)
      .then((response) => {
        console.log("Settings updated successfully", response.data);
      })
      .catch((e) => {
        console.log("Error updating settings", e);
      });
  };

  return {
    state: {
      isLoading,
      error,
      settings,
      hasNotiPermission,
    },
    actions: {
      handleToggle,
      requestPermission
    }
  };
};
