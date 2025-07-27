import { View, TextInput, Text, SafeAreaView, ScrollView, Pressable, Dimensions, Image} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { map } from 'eslint.config';
const screenHeight = Dimensions.get('window').height;

const Reservation_History = () => {
    const reservations = [
        {id:1, station:"Tarumt Parking Lot", date:"06/23/2025", startTime: '01:00PM', endTime: '02:00PM', status: 'Ongoing'},
        {id:2, station:"Tarumt Parking Lot", date:"06/23/2025", startTime: '01:00PM', endTime: '02:00PM', status: 'Cancelled'},
        {id:3, station:"Tarumt Parking Lot", date:"06/23/2025", startTime: '01:00PM', endTime: '02:00PM', status: 'Completed'},
    ]
    return (
        <>
            <SafeAreaView className="flex-1">
                <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }} >
                    {reservations.map((reservation,i)=>(
                        <Pressable key={reservation.id} onPress={() => router.push({pathname:"/reservation/reservation_detail"})}>
                            <View className='shadow-lg rounded-lg mb-2'>
                                <View className='border border-gray-300 rounded-lg p-2 bg-[#F5F5F5]'>
                                    <View className='flex-row justify-between mb-2'>
                                        <Text className='font-semibold text-xl'>TARUMT Parking Lot</Text>
                                        <Text className={`font-semibold text-xl text-${reservation.status === 'Ongoing'?'[#FFB300]'
                                                                                        : reservation.status === 'Cancelled' ? '[#F44336]': '[#4CAF50]'}`}>
                                                                                        {reservation.status}</Text>
                                    </View>
                                    <View className='flex-row justify-between'>
                                        <View>
                                            <Text className='font-semibold text-[#4CAF50]'>{reservation.date}</Text>
                                            <Text className='font-semibold text-[#4CAF50]'>{reservation.startTime} - {reservation.endTime}</Text>
                                        </View>
                                        <Image
                                            source={{ uri: 'https://picsum.photos/250?image=9' }}
                                            style={{ width: 99, height: 55 }}/>
                                    </View>
                                </View>
                            </View>
                        </Pressable>
                    ))}
                </ScrollView>
            </SafeAreaView>
        </>
    );
};

export default Reservation_History;
