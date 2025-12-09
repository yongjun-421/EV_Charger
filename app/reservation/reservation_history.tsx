import { View, Text, SafeAreaView, ScrollView, Pressable, FlatList, Image, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import apiClient from '~/api/client';
import { useEffect, useState } from 'react';
import { formatTime, formatDate } from '~/utils/timeFormatter';
import { useAuth } from '~/context/AuthContext';

const Reservation_History = () => {
    const { user, token } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [reservations, setReservations] = useState([]);
    const [refreshing, setRefreshing] = useState(false);
    const fetchData = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await apiClient.get(`/reservations`);
            const result = response.data.data ? response.data.data : response.data;

            setReservations(result);

        } catch (e) {
            console.error(e);
            setError(e.response?.data?.message || e.message || "Failed to load reservations");
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    }
    useEffect(() => {
        if (!user || !token) {
            return;
        }

        fetchData();
    }, [user, token]);

    const handleNavigation = (id) => {
        router.push({
            pathname: "/reservation/reservation_detail", params: {
                reservationId: id
            }
        });
    }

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
    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };
    return (
        <SafeAreaView className="flex-1 bg-white">

            <FlatList
                data={reservations}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 50 }}
                ListEmptyComponent={() => (
                    <Text className="text-center text-gray-500 mt-10">No reservations found.</Text>
                )}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                renderItem={({ item: reservation }) => (
                    <Pressable onPress={() => handleNavigation(reservation.id)}>
                        <View className='shadow-lg rounded-lg mb-2'>
                            <View className='border border-gray-300 rounded-lg p-2 bg-[#F5F5F5]'>
                                {/* Header: Title and Status */}
                                <View className='flex-row justify-between mb-2'>
                                    <Text className='font-semibold text-xl'>{reservation.charger.station?.name ?? "Station Name"}</Text>
                                    <Text className={`font-semibold text-xl ${reservation.status === 'upcoming' ? 'text-[#FFB300]' :
                                        reservation.status === 'cancelled' || reservation.status === 'no show' ? 'text-[#F44336]' :
                                            'text-[#4CAF50]'
                                        } capitalize`}>
                                        {reservation.status}
                                    </Text>
                                </View>

                                {/* Body: Date/Time and Image */}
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
