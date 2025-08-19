import { Tabs, router } from 'expo-router';
import BottomNavBar from '../../src/components/BottomNavBar';
import { TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const TabsLayout = () => {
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