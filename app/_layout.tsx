import{Stack} from 'expo-router';


const RootLayout = () => {
    return (
        <Stack>
            <Stack.Screen name='(tabs)' options={{headerShown:false,}}/>
            {/* <Stack.Screen name='index' options={{
                headerTitle: 'Home',
            }}/>
            <Stack.Screen name='map/map' options={{
                headerTitle: 'Map',
            }}/> */}
        </Stack>
    );
}

export default RootLayout;