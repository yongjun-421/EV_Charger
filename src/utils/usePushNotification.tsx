import { useEffect } from 'react';
import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { saveNotification } from '~/utils/storage';
import { syncDeviceToken } from '~/services/notificationService';

export const usePushNotifications = (userId: number) => {
  useEffect(() => {
    const init = async () => {
      await syncDeviceToken(userId);

      const initialNotification = await messaging().getInitialNotification();
      if (initialNotification) {
        console.log('App opened from QUIT state:', initialNotification);
        saveNotification(initialNotification);
      }
    };

    init();

    // 4. Foreground Handler
    const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
      console.log('Foreground Notification:', remoteMessage);

      // BETTER UX: Use a local banner instead of Alert.alert
      await Notifications.scheduleNotificationAsync({
        content: {
          title: remoteMessage.notification?.title || 'New Message',
          body: remoteMessage.notification?.body || '',
          data: remoteMessage.data,
        },
        trigger: null, // Show immediately
      });

      saveNotification(remoteMessage);
    });

    // 5. Background/Resume Handler
    const unsubscribeBackground = messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('App opened from BACKGROUND:', remoteMessage);
      saveNotification(remoteMessage);
    });

    return () => {
      unsubscribeForeground();
      unsubscribeBackground();
    };
  }, [userId]);
};