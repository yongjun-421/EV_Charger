import React from 'react';
import { Tabs, router,Redirect } from 'expo-router';
import { TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import BottomNavBar from '../../src/components/BottomNavBar';
import { usePushNotifications } from '~/utils/usePushNotification';
import '../../src/services/notificationsSetup';
import {useAuth} from '~/context/AuthContext';
const HeaderRightButtons = () => (
  <>
    <TouchableOpacity className="p-2">
      <MaterialIcons name="notifications" size={24} color="#374151" />
    </TouchableOpacity>
    <TouchableOpacity 
      onPress={() => router.push({ pathname: "settings" })} 
      className="p-2 mr-2"
    >
      <MaterialIcons name="settings" size={24} color="#374151" />
    </TouchableOpacity>
  </>
);

const TabsLayout = () => {
  const { user } = useAuth();

  // if (!user) {
  //   return <Redirect href="/login" />; 
  // }

  usePushNotifications(user?.id);

  return (
    <Tabs
      tabBar={(props) => <BottomNavBar {...props} />}
      screenOptions={{
        headerShown: false,
        headerStyle: {
          backgroundColor: 'transparent',
          shadowColor: 'transparent',
        },
      }}
    >
      <Tabs.Screen 
        name="index" 
        options={{ headerShown: true, title: `Welcome, ${user?.full_name || 'Guest'}` }} 
      />
      <Tabs.Screen name="map/map" />
      <Tabs.Screen 
        name="qr" 
        options={{ headerShown: true, title: 'Scan QR' }} 
      />
      <Tabs.Screen name="tripPlanner" />
      <Tabs.Screen 
        name="profile" 
        options={{
          headerShown: true,
          headerTitle: `Welcome, ${user?.full_name || 'Guest'}`,
          headerRight: () => <HeaderRightButtons />,
        }} 
      />
      <Tabs.Screen name="map/search" />
      <Tabs.Screen name="map/filter" />
      <Tabs.Screen name="station" />
    </Tabs>
  );
};

export default TabsLayout;