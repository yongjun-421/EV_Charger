import React from 'react';
import { Tabs, router, Redirect } from 'expo-router';
import { TouchableOpacity, ActivityIndicator, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import BottomNavBar from '../../src/components/BottomNavBar';
import { usePushNotifications } from '~/utils/usePushNotification';
import '../../src/services/notificationsSetup';
import { useAuth } from '~/context/AuthContext';
const HeaderRightButtons = () => (
  <>
    <TouchableOpacity className="p-2"
      onPress={() => router.push({ pathname: "/notification/notificationList" })}>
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
  const { user, token, isLoading } = useAuth();
  usePushNotifications(user?.id, isLoading ? null : token);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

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
