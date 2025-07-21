import{Stack} from 'expo-router';

const RootLayout = () => {
    return (
        <Stack>
            <Stack.Screen name='(tabs)' options={{headerShown:false,}}/>
            <Stack.Screen name='favorites' options={{headerTitle: 'Favorites'}}/> 
            <Stack.Screen name='reservations' options={{headerTitle: 'Reservations'}}/>
        </Stack>
    );
}

export default RootLayout;