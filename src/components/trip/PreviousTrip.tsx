import React, { useEffect, useState } from 'react';
import { View, Text, SafeAreaView, ScrollView, ActivityIndicator, Alert, Pressable, Button } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { formatDrivingTime, formatDate } from '~/utils/timeFormatter';
import { showNavigationOptions } from '~/services/navigationService';

const TripCard = ({ trip }) => {

    // Helper for marker colors
    const getIconColor = (type) => {
        if (type === 'start') return '#81C784'; // Green
        if (type === 'end') return '#F44336';   // Red
        return '#60A5FA';                       // Blue
    };

    const deleteTrip = async () => {
        try {
            const response = await apiClient.delete(`/trips/${trip.id}`);
            if (response.status) {
                Alert.alert("Delete Trip", "Trip deleted!");
            }
        } catch (e) {
            Alert.alert("Error", "Could not delete trip, please try later");
        }
    }

    return (
        <View className="border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-md">

            {/* Header: Info */}
            <View className='flex-row justify-between mb-4'>
                <View>
                    <Text className="text-xl font-bold">Vehicle #{trip.vehicleId}</Text>
                    <Text className="text-sm text-gray-600">Cost: RM {trip.estimatedCost}</Text>
                    <Text className="text-xs text-gray-500">{trip.date}</Text>
                </View>
                <View className='flex-col items-end'>
                    <Text className="text-lg text-[#777777]">Est. Driving Time</Text>
                    <Text className="text-3xl font-bold text-[#4CAF50]">{formatDrivingTime(trip.drivingTime)}</Text>
                </View>
            </View>
            <View className='items-center'>
                <View className='flex-row'>
                    <Text className="text-lg text-[#777777]">Est. Distance </Text>
                    <Text className="text-lg font-bold text-[#4CAF50]">{trip.totalDistance} km</Text>
                </View>
            </View>
            {/* Visual Route Timeline */}
            <View className="relative h-20 mt-4 w-[80%] items-center justify-center mx-auto">

                {/* The Green Line */}
                <View className='absolute top-[12px] h-1 w-full bg-[#81C784]' />

                {/* Markers */}
                <View className="absolute top-0 left-0 right-0 flex-row items-center">
                    {trip.visualWaypoints.map((wp, index) => (
                        <View
                            key={`marker-${index}`}
                            style={{
                                position: 'absolute',
                                left: `${wp.position}%`,
                                transform: [{ translateX: -14 }],
                            }}
                        >
                            <MaterialIcons name='location-on' size={28} color={getIconColor(wp.type)} />
                        </View>
                    ))}
                </View>

                {/* Text Labels */}
                <View className="absolute top-8 left-0 right-0 flex-row">
                    {trip.visualWaypoints.map((wp, index) => (
                        <View
                            key={`label-${index}`}
                            className='flex-col items-center'
                            style={{
                                position: 'absolute',
                                left: `${wp.position}%`,
                                transform: [{ translateX: -40 }],
                                width: 90,
                            }}
                        >
                            <Text numberOfLines={3}  className="text-xs text-center font-semibold text-[#777777]">
                                {wp.name}
                            </Text>
                            {wp.charge && <Text className="text-xs text-center text-[#777777]">{wp.charge}</Text>}
                        </View>
                    ))}
                </View>
            </View>
            {/* Action Button */}
            <View className="flex-row justify-between gap-3 mt-4">
                <Pressable className="flex-1 bg-red-500 py-3 rounded-xl items-center"
                    onPress={deleteTrip}>
                    <Text className="text-white font-semibold">Delete Trip</Text>
                </Pressable>
                <Pressable className="flex-1 bg-[#4CAF50] py-3 rounded-xl items-center"
                    onPress={() =>
                        showNavigationOptions(
                            trip.coordinates[2],
                            trip.coordinates[0],
                            trip.coordinates[1]
                        )
                    }>
                    <Text className="text-white font-semibold">Start Trip</Text>
                </Pressable>

            </View>
        </View>
    );
};

const PreviousTrip = () => {
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchTrips = async () => {
        try {
            const response = await apiClient.get('/trips/1');
            const formattedData = response.data.data.map(transformTripData);

            setTrips(formattedData);
        } catch (error) {
            console.error("Fetch error:", error);
            Alert.alert("Error", "Could not load trips.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTrips();
    }, []);

    const transformTripData = (apiTrip) => {
        const waypoints = apiTrip.waypoints || [];

        // Sort waypoints by sequence just in case
        waypoints.sort((a, b) => a.sequence_order - b.sequence_order);

        const count = waypoints.length;
        const coordinates = [];
        // Map waypoints to visual positions (0%, 50%, 100%, etc.)
        const visualWaypoints = waypoints.map((wp, index) => {
            let position = 0;
            let type = 'stop';
            let chargeLabel = '';
            coordinates.push({
                latitude: wp.latitude,
                longitude: wp.longitude
            })
            // Calculate Position Percentage
            if (count > 1) {
                position = (index / (count - 1)) * 100;
            }

            // Determine Type & Labels
            if (index === 0) {
                type = 'start';
                chargeLabel = `${apiTrip.start_battery_percent}%`;
            } else if (index === count - 1) {
                type = 'end';
                chargeLabel = `${apiTrip.end_battery_percent || '?'}%`;
            } else {
                // It's a charger stop
                type = 'charger';
                chargeLabel = 'Charging';
            }

            return {
                name: wp.name,
                type: type,
                position: position,
                charge: chargeLabel
            };
        });

        return {
            id: apiTrip.id,
            vehicleId: apiTrip.vehicles_id,
            estimatedCost: apiTrip.estimated_cost,
            totalDistance: apiTrip.total_distance,
            drivingTime: apiTrip.driving_time,
            date: formatDate(apiTrip.created_at),
            visualWaypoints: visualWaypoints,
            coordinates: coordinates
        };
    };

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-white">
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}
            >
                <View className="p-4">
                    {trips.length === 0 ? (
                        <Text className="text-center text-gray-500 mt-10">No previous trips found.</Text>
                    ) : (
                        trips.map((trip) => (
                            <TripCard key={trip.id} trip={trip} />
                        ))
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

export default PreviousTrip;