import{Tabs} from 'expo-router';


const TabsLayout = () => {
    return (
        <Tabs>
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Home',

                }}
            />
            <Tabs.Screen
                name="map/map"
                options={{
                    title: 'Map',

                }}
            />
        </Tabs>
    );
}

export default TabsLayout;