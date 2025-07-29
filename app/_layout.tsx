import{Stack} from 'expo-router';

const RootLayout = () => {
    return (
        <Stack>
            <Stack.Screen name='(tabs)' options={{headerShown:false,}}/>
            <Stack.Screen name='favorites' options={{headerTitle: 'Favorites'}}/> 
            <Stack.Screen name='reservation/reserve' options={{headerTitle: 'Reservations'}}/>
            <Stack.Screen name='reservation/reservation_history' options={{headerTitle: 'Reservation History'}}/>
            <Stack.Screen name='reservation/reservation_detail' options={{headerTitle: 'Reservation Detail'}}/>
            <Stack.Screen name='live_chat' options={{headerTitle: 'Live Chat'}}/>
            <Stack.Screen name='faq' options={{headerTitle: 'FAQs'}}/>
        </Stack>
    );
}

export default RootLayout;