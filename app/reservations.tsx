import { View, TextInput, Text, Image, TouchableOpacity, Pressable } from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome';
import Button from '~/components/Button';

const Reservation = () => {
    const bays = [
        { type: 'Type 2', status: 'Available', watt: '22kW' },
        { type: 'Type 2', status: 'Occupied', watt: '11kW' },
        { type: 'Type 2', status: 'Reserved', watt: '10kW' },
    ];
    return (
        <View className='flex-1 items-center p-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                <View className='flex-row justify-between mb-2'>
                    <Text className='font-semibold text-xl'>TARUMT Parking Lot</Text>
                </View>
                <View className='flex-row justify-between'>
                    <Text className='font-semibold'>[Address]</Text>
                    <Image
                        source={{ uri: 'https://picsum.photos/250?image=9' }}
                        style={{ width: 99, height: 55 }} />
                </View>
            </View>
            <View className='flex flex-row justify-start items-start w-full'>
                <View className='mr-2'>
                    <Icon name="heart" size={40} color="#4CAF50" />
                </View>
                <View className='flex flex-col'>
                    <Text>Date</Text>
                    <TouchableOpacity>
                        <Text className='text-[#4CAF50] font-semibold text-xl'>DD/MM/YYYY</Text>
                    </TouchableOpacity>
                </View>
            </View>
            <View className="h-px bg-gray-300 my-4 w-full" />
            <View className='flex flex-row w-full mb-4'>
                <View className='flex flex-row w-[47%]'>
                    <View className='mr-2'>
                        <Icon name="heart" size={40} color="#4CAF50" />
                    </View>
                    <View className='flex flex-col'>
                        <Text>Start Time</Text>
                        <TouchableOpacity>
                            <Text className='text-[#4CAF50] font-semibold text-xl'>--:--</Text>
                        </TouchableOpacity>
                    </View>
                </View>
                <View className="w-px bg-gray-300 mx-4 h-full" />
                <View className='flex flex-row'>
                    <View className='mr-2'>
                        <Icon name="heart" size={40} color="#4CAF50" />
                    </View>
                    <View className='flex flex-col w-[48%]'>
                        <Text>End Time</Text>
                        <TouchableOpacity>
                            <Text className='text-[#4CAF50] font-semibold text-xl'>--:--</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
            <View className='w-full mb-2'>
                <Text className='text-2xl font-semibold'>Select Connector</Text>
            </View>
            {bays.map((bay, i) => (
                <Pressable>
                    <View key={i} className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                        <View className='flex flex-row '>
                            <View className='w-[10%] flex justify-center '>
                                <Icon name="heart-o" size={24} color="#000" />
                            </View>
                            <View className='w-[90%] flex flex-col '>
                                <View className='flex flex-row justify-between '>
                                    <Text className='font-semibold'>{bay.type}</Text>
                                </View>
                                <View className='flex flex-row justify-between'>
                                    <Text>Bay {i + 1}</Text>
                                    <Text>{bay.watt} max</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                </Pressable>
            ))}
            <Button title="Reserve" onPress={() => alert('Pressed!')} className='w-[48%] rounded-lg bg-[#81C784] mt-auto'/>

        </View>
    );
};

export default Reservation;
