import { Stack } from 'expo-router';
import { TouchableOpacity, Text } from 'react-native';
import { router } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { AuthProvider } from '~/context/AuthContext';


const RootLayout = () => {
    return (
        <AuthProvider>
            <Stack>
                <Stack.Screen name='(tabs)' options={{ headerShown: false, }} />
                <Stack.Screen name='favorites' options={{ headerTitle: 'Favorites' }} />
                <Stack.Screen name='reservation/reservation' options={{ headerTitle: 'Reservation' }} />
                <Stack.Screen name='reservation/reservation_history' options={{ headerTitle: 'Reservation History' }} />
                <Stack.Screen name='reservation/reservation_detail' options={{ headerTitle: 'Reservation Detail' }} />
                <Stack.Screen name='notification/notificationList' options={{ headerTitle: 'Notification List' }} />
                <Stack.Screen name='notification/notificationSetting' options={{ headerTitle: 'Notification Setting' }} />
                <Stack.Screen name='live_chat' options={{ headerTitle: 'Live Chat' }} />
                <Stack.Screen name='activate' options={{ headerTitle: 'Activate Charger' }} />
                <Stack.Screen name='ongoingSession' options={{
                    headerTitle: 'Ongoing Session',
                    headerRight: () => (
                        <TouchableOpacity onPress={() => router.push({ pathname: '/live_chat' })}>
                            <MaterialIcons name='support-agent' size={24} color={'#212121'} />
                        </TouchableOpacity>
                    ),
                }} />

                <Stack.Screen name='myvehicles' options={{ headerTitle: 'My Vehicle' }} />
                <Stack.Screen name='addvehicle' options={{ headerTitle: 'Vehicle' }} />
                <Stack.Screen name='tier' options={{ headerTitle: 'Tier' }} />
                <Stack.Screen name='point_history' options={{ headerTitle: 'Point History' }} />


                <Stack.Screen name='settings' options={{ headerTitle: 'Settings' }} />
                <Stack.Screen name='membership' options={{ headerTitle: 'Membership' }} />
                <Stack.Screen name='voucher' options={{ headerTitle: 'Voucher' }} />
                <Stack.Screen name='login' options={{ headerShown: false, headerTitle: 'Login' }} />
                <Stack.Screen name='register' options={{ headerShown: false, headerTitle: 'Register' }} />
                <Stack.Screen name='forgotPassword' options={{ headerShown: false, headerTitle: 'Profile' }} />
                <Stack.Screen name='faq' options={{
                    headerTitle: 'FAQs',
                    headerRight: () => (
                        <TouchableOpacity onPress={() => router.push({ pathname: '/live_chat' })}>
                            <MaterialIcons name='support-agent' size={24} color={'#212121'} />
                        </TouchableOpacity>
                    ),
                }} />
                <Stack.Screen name='maproute' options={{ headerShown: false }} />
            </Stack>
        </AuthProvider>
    );
};
export default RootLayout;

