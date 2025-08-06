import{Stack} from 'expo-router';
import { TouchableOpacity, Text } from 'react-native';
import { router} from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons  } from '@expo/vector-icons';


const RootLayout = () => {
    return (
        <Stack>
            <Stack.Screen name='(tabs)' options={{headerShown:false,}}/>
            <Stack.Screen name='favorites' options={{headerTitle: 'Favorites'}}/>
            <Stack.Screen name='reservation/reservation' options={{headerTitle: 'Reservation'}}/>
            <Stack.Screen name='reservation/reservation_history' options={{headerTitle: 'Reservation History'}}/>
            <Stack.Screen name='reservation/reservation_detail' options={{headerTitle: 'Reservation Detail'}}/>
            <Stack.Screen name='live_chat' options={{headerTitle: 'Live Chat'}}/>
            <Stack.Screen name='faq' options={{
                headerTitle: 'FAQs',
                headerRight: () =>(
                    <TouchableOpacity onPress={() => router.push({pathname : '/live_chat'})}>
                        <MaterialIcons name='support-agent' size={24} color={'#212121'}/>
                    </TouchableOpacity>
                ),
                }}/>
        </Stack>
    );
}


export default RootLayout;

