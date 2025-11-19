import { Tabs, router } from 'expo-router';
import BottomNavBar from '../../src/components/BottomNavBar';
import { TouchableOpacity, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import apiClient from '~/api/client';
import { registerForPushNotificationsAsync } from '~/services/notificationService';
import * as Notifications from 'expo-notifications';
import { getData, storeData, removeData } from '~/utils/storage';
import "../../src/services/notificationsSetup";

const TabsLayout = () => {
  useEffect(() => {
    async function initPush() {
      // Android notification channel
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "Default",
          importance: Notifications.AndroidImportance.MAX,
        });
      }

      // Register token
      const token = await registerForPushNotificationsAsync();
      const storedToken = await getData('device_token');
      console.log(storedToken)
      if (token && token !== storedToken) {
        
        await apiClient.post('/store-device-token', {
          member_id: 1,
          device_token: token,
        }).then(() => {
          storeData('device_token', token);
          console.log('Push notification token registered successfully!');
        }).catch(() => {
          console.log('Failed to register push notification token.');
        });
      }else{
        console.log("Token is up to date. No server call needed.");
      }

      // Foreground listener
      const subscription = Notifications.addNotificationReceivedListener(notification => {
        console.log('Received notification in foreground:', notification);
        // Optionally: show an in-app alert or banner
      });

      return () => subscription.remove(); 
    }

    initPush();
  }, []);

    return (
        <Tabs
            tabBar={(props) => <BottomNavBar {...props} />}
            screenOptions={{
                headerShown: true,
                headerStyle: {
                    backgroundColor: 'transparent',
                    shadowColor: 'transparent',
                },
            }}

        >
            <Tabs.Screen name="index" options={{ title: 'Welcome, [User]' }} />
            <Tabs.Screen name="map/map" options={{ headerShown: false }} />
            <Tabs.Screen name="qr" options={{ title: 'Scan QR' }} />
            <Tabs.Screen name="tripPlanner" options={{ headerShown: false }} />
            <Tabs.Screen name="profile" options={{
                headerTitle: 'Hello [user]',
                headerRight: () => (
                    <>
                        <TouchableOpacity className="p-2">
                            <MaterialIcons name="notifications" size={24} color="#374151" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => router.push({ pathname: "settings" })} className="p-2 mr-2">
                            <MaterialIcons name="settings" size={24} color="#374151" />
                        </TouchableOpacity>
                    </>
                ),
            }} />
            <Tabs.Screen name="map/search" options={{ headerShown: false  }} />
            <Tabs.Screen name="map/filter" options={{ headerShown: false  }} />
            <Tabs.Screen name="station" options={{ headerShown: false }} />
        </Tabs>
    );
}

export default TabsLayout;