// import * as Device from 'expo-device';
// import * as Notifications from 'expo-notifications';
// import Constants from 'expo-constants';
// import { Alert, Linking, Platform } from 'react-native';

// async function ensureNotificationPermissions(){
//   const { status: existingStatus } = await Notifications.getPermissionsAsync();
    
//     let finalStatus = existingStatus;

//     if (existingStatus !== 'granted') {
//       const { status } = await Notifications.requestPermissionsAsync();
//       finalStatus = status;
//     }

//     if (finalStatus !== 'granted') {
      
//       Alert.alert(
//         "Notifications Disabled",
//         "To receive updates, you must enable notifications in your settings.",
//         [
//           { text: "Cancel", style: "cancel" },
//           { 
//             text: "Open Settings", 
//             onPress: () => {
//               if (Platform.OS === 'ios') {
//                 Linking.openURL('app-settings:');
//               } else {
//                 Linking.openSettings();
//               }
//             } 
//           }
//         ]
//       );
//       return false;
//     }

//     return true;
// };

// async function registerForPushNotificationsAsync() {
//   let token;

//   if (Device.isDevice) {
//     const hasPermission = await ensureNotificationPermissions();
//     if(!hasPermission){
//       console.log('Failed to get push token for push notification!');
//       return;
//     }

//     console.log('Attempting to get token with projectId:', Constants.expoConfig?.extra?.eas?.projectId);
//     try {
//       const projectId = Constants.expoConfig?.extra?.eas?.projectId;

//       if (!projectId) {
//         throw new Error('Project ID is not defined in app.json. Please run "eas project:id" and add it to "extra.eas.projectId".');
//       }
//       token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
//     } catch (e) {
//       console.error('Failed to get push token:', e);
//     }
//     console.log(token);
//   } else {
//     alert('Must use physical device for Push Notifications');
//   }

//   if (Platform.OS === 'android') {
//     Notifications.setNotificationChannelAsync('default', {
//       name: 'default',
//       importance: Notifications.AndroidImportance.MAX,
//       vibrationPattern: [0, 250, 250, 250],
//       lightColor: '#FF231F7C',
//     });
    
//   }

//   console.log('Push notification token:', token);
//   return token;
// }

// export { registerForPushNotificationsAsync, ensureNotificationPermissions };
import messaging from '@react-native-firebase/messaging';
import * as Device from 'expo-device';
import { Alert, Linking, Platform } from 'react-native';
import apiClient from '~/api/client';
import * as Notifications from 'expo-notifications';

async function ensureNotificationPermissions() {
    if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }
  const authStatus = await messaging().hasPermission();
  
  const enabled =
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL;

  if (enabled) {
    return true;
  }

  // 2. Request permissions if not already granted
  try {
    const newStatus = await messaging().requestPermission();
    
    const granted =
      newStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      newStatus === messaging.AuthorizationStatus.PROVISIONAL;

    if (granted) {
      return true;
    }
  } catch (error) {
    console.error('Permission request failed:', error);
  }

  // 3. If denied, show Alert with settings link
  Alert.alert(
    "Notifications Disabled",
    "To receive updates, you must enable notifications in your settings.",
    [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Open Settings", 
        onPress: () => {
          if (Platform.OS === 'ios') {
            Linking.openURL('app-settings:');
          } else {
            Linking.openSettings();
          }
        } 
      }
    ]
  );
  return false;
}

async function registerForPushNotificationsAsync() {
  let token;

  try {
    if (!Device.isDevice && Platform.OS === 'ios') {
       console.log('FCM is not supported on iOS Simulators (unless on macOS 13+ with specific setup)');
       return;
    }

    const hasPermission = await ensureNotificationPermissions();
    if (!hasPermission) {
      console.log('Failed to get FCM token: Permission denied');
      return;
    }

    if (Platform.OS === 'ios') {
      await messaging().registerDeviceForRemoteMessages();
    }

    token = await messaging().getToken();
    console.log('Notification token obtained');

  } catch (e) {
    console.error('Failed to get FCM token:', e);
  }

  return token;
}

async function syncDeviceToken(userId?: number, authToken?: string | null) {
  if (!userId || !authToken) return;

  try {
    const token = await registerForPushNotificationsAsync();
    if (!token) return;

    // Sync for each authenticated session: the same device can use different accounts.
    await apiClient.post('/store-device-token', {
      device_token: token,
    }, { headers: { Authorization: `Bearer ${authToken}` } });
    console.log('Token synced with backend');
  } catch (error) {
    console.warn('Notification token sync failed. Check the backend connection and reload.',
      error instanceof Error ? error.message : 'Backend connection unavailable');
  }
}

export { registerForPushNotificationsAsync, ensureNotificationPermissions, syncDeviceToken };
