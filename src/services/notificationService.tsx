import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Alert, Linking, Platform } from 'react-native';
import { storeData } from '~/utils/storage';

async function ensureNotificationPermissions(){
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
    
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      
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

    return true;
};

async function registerForPushNotificationsAsync() {
  let token;

  if (Device.isDevice) {
    const hasPermission = await ensureNotificationPermissions();
    if(!hasPermission){
      console.log('Failed to get push token for push notification!');
      return;
    }
    // const { status: existingStatus } = await Notifications.getPermissionsAsync();
    // let finalStatus = existingStatus;
    // if (existingStatus !== 'granted') {
    //   const { status } = await Notifications.requestPermissionsAsync();
    //   finalStatus = status;
    // }
    // if (finalStatus !== 'granted') {
    //   console.log('Failed to get push token for push notification!');
    //   return;
    // }
    console.log('Attempting to get token with projectId:', Constants.expoConfig?.extra?.eas?.projectId);
    try {
      const projectId = Constants.expoConfig?.extra?.eas?.projectId;

      if (!projectId) {
        throw new Error('Project ID is not defined in app.json. Please run "eas project:id" and add it to "extra.eas.projectId".');
      }
      token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      storeData('device_token', token);
    } catch (e) {
      console.error('Failed to get push token:', e);
    }
    console.log(token);
  } else {
    alert('Must use physical device for Push Notifications');
  }

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
    
  }

  console.log('Push notification token:', token);
  return token;
}
export { registerForPushNotificationsAsync, ensureNotificationPermissions };