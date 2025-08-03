import{Tabs} from 'expo-router';
import BottomNavBar from '../../src/components/BottomNavBar';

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
            {/* <Tabs.Screen name="profile" options={{ headerShown: false }} /> */}
            <Tabs.Screen name="station" options={{ headerShown: false}} />
        </Tabs>
    );
}

export default TabsLayout;