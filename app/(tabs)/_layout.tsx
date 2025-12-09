import React from 'react';
import { Tabs, router } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import BottomNavBar from '../../src/components/BottomNavBar';
import { usePushNotifications } from '~/utils/usePushNotification';
import '../../src/services/notificationsSetup';
import { StripeProvider } from '@stripe/stripe-react-native';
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
  // TODO: Replace '1' with actual dynamic user ID from your Auth Context/Store
  const currentUserId = 1;

  usePushNotifications(currentUserId);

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
        options={{ headerShown: true, title: 'Welcome, [User]' }}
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
          headerTitle: 'Hello [user]',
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