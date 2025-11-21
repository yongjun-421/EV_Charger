import { View, Text, SafeAreaView, ScrollView, Pressable, FlatList, Image, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
// import { reservations } from '../../src/models/ReservationHistoryModel';
import apiClient from '~/api/client';
import { useEffect, useState } from 'react';

const Reservation_History = () => {

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [reservations, setReservations] = useState([]);
    const formatTime = (timeString) => {
        if (!timeString) return '';
        const [hours, minutes] = timeString.split(':');

        let h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';

        h = h % 12;
        h = h ? h : 12;

        return `${h}:${minutes} ${ampm}`;
    };
    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            setError(null);

            try {
                const response = await apiClient.get(`/reservations/${1}`);
                const result = response.data.data ? response.data.data : response.data;

                setReservations(result);

            } catch (e) {
                console.error(e);
                setError(e.response?.data?.message || e.message || "Failed to load reservations");
            } finally {
                setIsLoading(false);
            }
        }
        fetchData();
    }, []);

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
                <ActivityIndicator size="large" />
                <Text>Loading station data...</Text>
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
            {/* 1. Use FlatList instead of ScrollView + Map 
           2. contentContainerStyle handles the padding inside the scroll area
        */}
            <FlatList
                data={reservations}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 50 }}
                ListEmptyComponent={() => (
                    <Text className="text-center text-gray-500 mt-10">No reservations found.</Text>
                )}
                renderItem={({ item: reservation }) => (
                    <Pressable onPress={() => handleNavigation(reservation.id)}>
                        <View className='shadow-lg rounded-lg mb-2'>
                            <View className='border border-gray-300 rounded-lg p-2 bg-[#F5F5F5]'>
                                {/* Header: Title and Status */}
                                <View className='flex-row justify-between mb-2'>
                                    <Text className='font-semibold text-xl'>TARUMT Parking Lot</Text>
                                    <Text className={`font-semibold text-xl ${reservation.status === 'Ongoing' ? 'text-[#FFB300]' :
                                            reservation.status === 'Cancelled' || reservation.status === 'No Show' ? 'text-[#F44336]' :
                                                'text-[#4CAF50]'
                                        }`}>
                                        {reservation.status}
                                    </Text>
                                </View>

                                {/* Body: Date/Time and Image */}
                                <View className='flex-row justify-between'>
                                    <View>
                                        <Text className='font-semibold text-[#4CAF50]'>{reservation.date}</Text>
                                        <Text className='font-semibold text-[#4CAF50]'>
                                            {formatTime(reservation.start_time)} - {formatTime(reservation.end_time)}
                                        </Text>
                                    </View>
                                    <Image
                                        source={{ uri: reservation.charger.station.picture }}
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
