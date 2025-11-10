import { View, TextInput, Text, SafeAreaView, ScrollView, Pressable, Dimensions, Image} from 'react-native';
import { router } from 'expo-router';
import ChargingStation from '~/components/ChargingStation';
const screenHeight = Dimensions.get('window').height;

const Map = () => {
    return (
        <>
            <SafeAreaView className="flex-1">
                <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }} >
                    {/* <ChargingStation onPress={() => router.push({ pathname: "/station" })}/> */}
                </ScrollView>
            </SafeAreaView>
        </>
    );
};

export default Map;
