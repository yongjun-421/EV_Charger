import { View, TextInput, Text, SafeAreaView, ScrollView, Pressable, Dimensions, Image} from 'react-native';
import { MaterialIcons, MaterialCommunityIcons  } from '@expo/vector-icons';
import { router } from 'expo-router';
const screenHeight = Dimensions.get('window').height;

const Map = () => {
    return (
        <>
            <SafeAreaView className="flex-1">
                <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }} >
                    <Pressable onPress={() => router.push({pathname:"/station"})}>
                        <View className='shadow-lg rounded-lg mb-2'>
                            <View className='border border-gray-300 rounded-t-lg p-2 bg-[#F5F5F5]'>
                                <View className='flex-row justify-between mb-2'>
                                    <Text className='font-semibold text-xl'>TARUMT Parking Lot</Text>
                                    <View className='flex-row items-center'>
                                        <MaterialCommunityIcons name="star" size={22} color="#FFB300" />
                                        <Text className='font-semibold text-xl text-[#FFB300]'>5.0</Text>
                                    </View>
                                </View>
                                <View className='flex-row justify-between'>
                                    <View className='flex-col w-[70%]'>
                                    <Text className=''>Bangunan Tan Sri Khaw Kai Boh (Block A), Jalan Genting Kelang, Setapak, 53300 Kuala Lumpur, Federal Territory of Kuala Lumpur</Text>
                                    </View>
                                    <Image
                                        source={{ uri: 'https://picsum.photos/250?image=9' }}
                                        
                                        className='rounded-lg w-[30%]  h-full'/>
                                </View>
                                
                            </View>
                            <View className='border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between'>
                                <Text>Type 2 (cable)</Text>
                                <Text>1/3</Text>
                            </View>
                        </View>
                    </Pressable>
                </ScrollView>
            </SafeAreaView>
        </>
    );
};

export default Map;
