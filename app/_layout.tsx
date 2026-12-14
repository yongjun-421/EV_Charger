import '../global.css';
import { Stack } from 'expo-router';
import { TouchableOpacity, Text } from 'react-native';
import { router } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';

import { QueueProvider } from '~/context/QueueContext';
import { AuthProvider } from '~/context/AuthContext';
import { StripeProvider } from '@stripe/stripe-react-native';
import { stripeTestKey } from '~/services/WalletPaymentService';


const RootLayout = () => {
    return (
        <StripeProvider publishableKey={stripeTestKey.startsWith('pk_test_') ? stripeTestKey : ''} urlScheme="EVCharger">
            <AuthProvider>
                <QueueProvider>
                <Stack>
                    <Stack.Screen name='(tabs)' options={{ headerShown: false, }} />
                    <Stack.Screen name='bookmarks' options={{ headerTitle: 'Bookmarks' }} />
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
                    <Stack.Screen name='summary' options={{ headerTitle: 'Session Summary' }} />
                    <Stack.Screen name='session_history' options={{ headerTitle: 'Session History' }} />

                    <Stack.Screen name='myvehicles' options={{ headerTitle: 'My Vehicle' }} />
                    <Stack.Screen name='addvehicle' options={{ headerTitle: 'Add Vehicle' }} />
                    <Stack.Screen name='editvehicle' options={{ headerTitle: 'Edit Vehicle' }} />
                    <Stack.Screen name='tier' options={{ headerTitle: 'Tier Benefits' }} />
                    <Stack.Screen name='point_history' options={{ headerTitle: 'Point History' }} />
                    <Stack.Screen name='referral' options={{ headerTitle: 'Referral' }} />



                    <Stack.Screen name='settings' options={{ headerTitle: 'Settings' }} />
                    <Stack.Screen name='membership' options={{ headerTitle: 'Membership' }} />
                    <Stack.Screen name='plan_checkout' options={{ headerTitle: 'Plan Checkout' }} />
                    <Stack.Screen name='voucher_center' options={{ headerTitle: 'Voucher Center' }} />
                    <Stack.Screen name='voucher_detail' options={{ headerTitle: 'Voucher Detail' }} />
                    <Stack.Screen name='voucher' options={{ headerTitle: 'My Voucher',
                        headerRight: () => (
                            <TouchableOpacity onPress={() => router.push({ pathname: '/voucher_center' })}>
                                <Text className='text-green-600'>Voucher Center</Text>
                            </TouchableOpacity>
                        )
                     }} />
                    <Stack.Screen name='wallet' options={{ headerTitle: 'Wallet' }} />
                    <Stack.Screen name='card' options={{ headerTitle: 'Card' }} />
                    <Stack.Screen name='topup' options={{ headerTitle: 'Top Up' }} />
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
                </QueueProvider>
            </AuthProvider>
        </StripeProvider>
    );
};
export default RootLayout;

