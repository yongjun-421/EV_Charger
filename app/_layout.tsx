import{Stack} from 'expo-router';

const RootLayout = () => {
    return (
        <Stack>
            <Stack.Screen name='(tabs)' options={{headerShown:false,}}/>
            <Stack.Screen name='favorites' options={{headerTitle: 'Favorites'}}/> 
        </Stack>
    );
}

export default RootLayout;