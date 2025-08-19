import { View, Text, Pressable, Image } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';

const ChargingStation = ({onPress, station}) => {
    return (
        <Pressable onPress={onPress}>
            <View className='shadow-lg rounded-lg mb-2'>
                <View className='border border-gray-300 rounded-t-lg p-2 bg-white'>
                    <View className='flex-row justify-between mb-2'>
                        <Text className='font-semibold text-xl'>TARUMT Parking Lot</Text>
                        <View className='flex-row items-center'>
                            <MaterialCommunityIcons name="star" size={22} color="#FFB300" />
                            <Text className='font-semibold text-xl text-[#FFB300]'>5.0</Text>
                        </View>
                    </View>
                    <View className='flex-row justify-between'>
                        <View className='flex-col w-[70%] '>
                            <Text className='text-gray-500'>Bangunan Tan Sri Khaw Kai Boh (Block A), Jalan Genting Kelang, Setapak, 53300 Kuala Lumpur, Federal Territory of Kuala Lumpur</Text>
                        </View>
                        <Image
                            source={{ uri: 'https://picsum.photos/250?image=9' }}

                            className='rounded-lg w-[30%]  h-full' />
                    </View>

                </View>
                <View className='border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between'>
                    <Text>Type 2 (cable)</Text>
                    <Text>1/3</Text>
                </View>
            </View>
        </Pressable>);
}

export default ChargingStation;