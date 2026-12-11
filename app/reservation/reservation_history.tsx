import { View, Text, SafeAreaView, Pressable, FlatList, Image, ActivityIndicator, RefreshControl } from 'react-native';
import { formatTime, formatDate } from '~/utils/timeFormatter';
import { useReservationHistoryViewModel } from '~/viewModels/useReservationHistoryViewModel';
import { router } from 'expo-router';

const Reservation_History = () => {
    const { state, actions } = useReservationHistoryViewModel();
    const { isLoading, error, reservations, refreshing } = state;

    if (isLoading) {
        return (
            <View className='flex-1 justify-center items-center'>
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    if (error) {
        return (
            <View className='flex-1 justify-center items-center'>
                <Text>{error}</Text>
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-white">
            <FlatList
                ListHeaderComponent={<Pressable accessibilityRole="button" onPress={()=>router.push('/partnerReservations')} className="bg-green-100 p-4 rounded-xl mb-4">
                    <Text className="text-green-900 font-semibold">View partner charger reservations →</Text>
                </Pressable>}
                data={reservations}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 50 }}
                ListEmptyComponent={() => (
                    <Text className="text-center text-gray-500 mt-10">No reservations found.</Text>
                )}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={actions.onRefresh} />}
                renderItem={({ item: reservation }) => (
                    <Pressable onPress={() => actions.handleNavigation(reservation.id)}>
                        <View className='shadow-lg rounded-lg mb-2'>
                            <View className='border border-gray-300 rounded-lg p-2 bg-[#F5F5F5]'>
                                <View className='flex-row justify-between mb-2'>
                                    <Text className='font-semibold text-xl'>{reservation.charger.station?.name ?? "Station Name"}</Text>
                                    <Text className={`font-semibold text-xl ${reservation.status === 'upcoming' ? 'text-[#FFB300]' :
                                        reservation.status === 'cancelled' || reservation.status === 'no show' ? 'text-[#F44336]' :
                                            'text-[#4CAF50]'
                                        } capitalize`}>
                                        {reservation.status}
                                    </Text>
                                </View>

                                <View className='flex-row justify-between'>
                                    <View>
                                        <Text className='font-semibold text-[#4CAF50]'>{formatDate(reservation.date)}</Text>
                                        <Text className='font-semibold text-[#4CAF50]'>
                                            {formatTime(reservation.start_time)} - {formatTime(reservation.end_time)}
                                        </Text>
                                    </View>
                                    <Image
                                        source={{ uri: reservation.charger.station?.picture || 'https://via.placeholder.com/150' }}
                                        className='rounded-lg w-[30%] h-14'
                                    />
                                </View>
                            </View>
                        </View>
                    </Pressable>
                )}
            />
        </SafeAreaView>
    );
};

export default Reservation_History;
