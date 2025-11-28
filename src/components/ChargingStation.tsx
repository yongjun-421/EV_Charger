import { View, Text, Pressable, Image } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';

const ChargingStation = ({onPress, station}) => {
    return (
        <Pressable onPress={onPress}>
            <View className='shadow-lg rounded-lg mb-2'>
                <View className='border border-gray-300 rounded-t-lg p-2 bg-white'>
                    <View className='flex-row justify-between mb-2'>
                        <Text className='font-semibold text-xl'>{station.name}</Text>
                        <View className='flex-row items-center'>
                            <MaterialCommunityIcons name="star" size={22} color="#FFB300" />
                            <Text className='font-semibold text-xl text-[#FFB300]'>{Number(station.average_rating || 0).toFixed(1)}</Text>
                        </View>
                    </View>
                    <View className='flex-row justify-between'>
                        <View className='flex-col w-[70%] pr-1'>
                            <Text className='text-gray-500'>{station.address}</Text>
                        </View>
                        <Image
                            source={{ uri: station.picture }}
                            className='rounded-lg w-[30%]  h-20' />
                    </View>

                </View>
                <View className='border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between'>
                    <Text>{(station.connector_types).join(', ')}</Text>
                    <Text>{station.available_chargers_count} / {station.chargers.length}</Text>
                </View>
            </View>
        </Pressable>);
}

export default ChargingStation;