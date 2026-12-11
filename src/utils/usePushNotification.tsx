import { useEffect } from 'react';
import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { saveNotification } from '~/utils/storage';
import { syncDeviceToken } from '~/services/notificationService';

export const usePushNotifications = (userId?: number, authToken?: string | null) => {
  useEffect(() => {
    if (!userId || !authToken) return;

    const init = async () => {
      await syncDeviceToken(userId, authToken);

      const initialNotification = await messaging().getInitialNotification();
      if (initialNotification) {
        console.log('App opened from QUIT state:', initialNotification);
        saveNotification(initialNotification);
      }
    };

    init();

    const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
      console.log('Foreground Notification:', remoteMessage);

      await Notifications.scheduleNotificationAsync({
        content: {
          title: remoteMessage.notification?.title || 'New Message',
          body: remoteMessage.notification?.body || '',
          data: remoteMessage.data,
        },
        trigger: null, 
      });

      saveNotification(remoteMessage);
    });

    const unsubscribeBackground = messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('App opened from BACKGROUND:', remoteMessage);
      saveNotification(remoteMessage);
    });

    return () => {
      unsubscribeForeground();
      unsubscribeBackground();
    };
  }, [userId, authToken]);
};
