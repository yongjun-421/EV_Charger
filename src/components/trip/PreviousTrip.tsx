import React, { useEffect, useRef, useState } from 'react';
import { View, Text, SafeAreaView, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { formatDrivingTime, formatDate } from '~/utils/timeFormatter';
import PopUpModal from '../Modal/PopUpModal';
import { useSavedTripNavigation } from '~/viewModels/useSavedTripNavigation';
import { useAuth } from '~/context/AuthContext';
import { useIsFocused } from '@react-navigation/native';

const TripCard = ({ trip, onDeletePress, onStartPress, opening, busy }) => {

    const getIconColor = (type) => {
        if (type === 'start') return '#81C784';
        if (type === 'end') return '#F44336';
        return '#60A5FA';
    };

    return (
        <View className="border bg-[#F5F5F5] border-gray-300 rounded-lg p-4 mb-4 shadow-md">
            <View className='flex-row justify-between mb-4'>
                <View>
                    <Text className="text-xl font-bold">{trip.vehicle?.license_plate || 'Vehicle unavailable'}</Text>
                    <Text className="text-sm text-gray-600">{trip.estimatedCost === null ? 'Estimated cost unavailable' : `Est. cost: RM ${trip.estimatedCost}`}</Text>
                    <Text className="text-xs text-gray-500">{trip.date}</Text>
                </View>
                <View className='flex-col items-end'>
                    <Text className="text-lg text-[#777777]">Est. Driving Time</Text>
                    <Text className="text-lg font-bold text-[#4CAF50]">{trip.drivingTime == null ? 'Refresh on opening' : formatDrivingTime(trip.drivingTime)}</Text>
                </View>
            </View>
            
            <View className='items-center'>
                <View className='flex-row'>
                    <Text className="text-lg text-[#777777]">Est. Distance </Text>
                    <Text className="text-lg font-bold text-[#4CAF50]">{trip.totalDistance == null ? 'Refresh on opening' : `${trip.totalDistance} km`}</Text>
                </View>
            </View>

            {/* Visual Route Timeline */}
            <View className="relative h-20 mt-4 w-[80%] items-center justify-center mx-auto">
                <View className='absolute top-[12px] h-1 w-full bg-[#81C784]' />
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

                <View className="absolute top-8 left-0 right-0 flex-row">
                    {trip.visualWaypoints.map((wp, index) => (
                        <View
                            key={`label-${index}`}
                            className='flex-col items-center'
                            style={{
                                position: 'absolute',
                                left: `${wp.position}%`,
                                transform: [{ translateX: -40 }],
                                width: 85,
                            }}
                        >
                            <Text numberOfLines={3} className="text-xs text-center font-semibold text-[#777777]">
                                {wp.name}
                            </Text>
                            {wp.charge && <Text className="text-xs text-center text-[#777777]">{wp.charge}</Text>}
                        </View>
                    ))}
                </View>
            </View>

            {/* Action Buttons */}
            <View className="flex-row justify-between gap-3 mt-4">
                <Pressable className="flex-1 bg-red-500 py-3 rounded-xl items-center"
                    disabled={busy}
                    onPress={() => onDeletePress(trip.id)}>
                    <Text className="text-white font-semibold">Delete Trip</Text>
                </Pressable>
                <Pressable className="flex-1 bg-[#4CAF50] py-3 rounded-xl items-center"
                    disabled={busy} onPress={() => onStartPress(trip.id)}>
                    <Text className="text-white font-semibold">{opening ? 'Opening route…' : 'Start Trip'}</Text>
                </Pressable>
            </View>
        </View>
    );
};

const PreviousTrip = () => {
    const { token } = useAuth();
    const focused = useIsFocused();
    const navigation = useSavedTripNavigation(token, focused);
    const requestVersion = useRef(0);
    const [owner, setOwner] = useState(null);
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [modalVisible, setModalVisible] = useState(false);
    const [modalHeader, setModalHeader] = useState('');
    const [modalText, setModalText] = useState('');
    const [modalButtonText, setModalButtonText] = useState('');
    const [modalColor, setModalColor] = useState('');
    const [modalIcon, setModalIcon] = useState('');
    const [modalAction, setModalAction] = useState(() => {}); 

    const fetchTrips = async () => {
        if (!token || !focused) return;
        const version = ++requestVersion.current;
        setLoading(true);
        setLoadError('');
        try {
            const response = await apiClient.get('/trips');
            if (version !== requestVersion.current) return;
            const formattedData = response.data.data.map(transformTripData);
            setTrips(formattedData);
        } catch (error) {
            if (version === requestVersion.current) setLoadError('Could not load previous trips. Please retry.');
        } finally {
            if (version === requestVersion.current) setLoading(false);
        }
    };

    const handleDeletePress = async (tripId) => {
        const version = requestVersion.current;
        try {
            const response = await apiClient.delete(`/trips/${tripId}`);
            if (version !== requestVersion.current) return;
            
            if (response.status === 200 || response.status === 204) {
                setTrips(prev => prev.filter(t => t.id !== tripId));
                
                setModalHeader("Success");
                setModalText("Trip deleted successfully.");
                setModalButtonText("Close");
                setModalColor("#4CAF50");
                setModalIcon("check-circle-outline");
                setModalAction(() => () => closeModal());
                setModalVisible(true);
            }
        } catch (e) {
            if (version !== requestVersion.current) return;
            console.error("Delete Error", e);
            setModalHeader("Error");
            setModalText("Could not delete trip. Please try again later.");
            setModalButtonText("Close");
            setModalColor("#F44336");
            setModalIcon("error-outline");
            setModalAction(() => () => closeModal());
            setModalVisible(true);
        }
    };

    const closeModal = () => {
        setModalVisible(false);
    };

    useEffect(() => {
        setTrips([]);
        setOwner(token);
        setLoadError('');
        setModalVisible(false);
        if (token && focused) void fetchTrips();
        else setLoading(false);
        return () => { requestVersion.current++; };
    }, [token, focused]);

    const transformTripData = (apiTrip) => {
        const waypoints = [...(apiTrip.waypoints || [])];
        waypoints.sort((a, b) => a.sequence_order - b.sequence_order);

        const count = waypoints.length;
        const coordinates = [];

        const visualWaypoints = waypoints.map((wp, index) => {
            let position = 0;
            let type = 'stop';
            let chargeLabel = '';
            coordinates.push({
                latitude: Number(wp.latitude),
                longitude: Number(wp.longitude)
            })

            if (count > 1) {
                position = (index / (count - 1)) * 100;
            }

            if (index === 0) {
                type = 'start';
                chargeLabel = `${apiTrip.start_battery_percent}%`;
            } else if (index === count - 1) {
                type = 'end';
                chargeLabel = `${apiTrip.end_battery_percent ?? '?'}%`;
            } else {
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
            vehicle: apiTrip.vehicle,
            estimatedCost: apiTrip.estimated_cost,
            totalDistance: apiTrip.total_distance,
            drivingTime: apiTrip.driving_time,
            date: formatDate(apiTrip.created_at),
            visualWaypoints: visualWaypoints,
            coordinates: coordinates
        };
    };

    if (loading || owner !== token) {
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
                    {!!navigation.error && <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-3">{navigation.error}</Text>}
                    {!!loadError && <View><Text className="text-amber-800">{loadError}</Text>
                        <Pressable onPress={fetchTrips} className="py-3"><Text>Retry</Text></Pressable></View>}
                    {trips.length === 0 ? (
                        <Text className="text-center text-gray-500 mt-10">{loadError ? 'Previous trips are currently unavailable.' : 'No previous trips found.'}</Text>
                    ) : (
                        trips.map((trip) => (
                            <TripCard 
                                key={trip.id} 
                                trip={trip} 
                                onDeletePress={handleDeletePress} 
                                onStartPress={navigation.open}
                                opening={navigation.openingId === trip.id}
                                busy={navigation.openingId !== null}
                            />
                        ))
                    )}
                </View>
            </ScrollView>

            <PopUpModal
                showModal={modalVisible}
                closeModal={closeModal}
                action={modalAction}
                header={modalHeader}
                text={modalText}
                buttonText={modalButtonText}
                buttonColor={modalColor}
                icon={modalIcon}
                color={modalColor}
            />
        </SafeAreaView>
    );
}

export default PreviousTrip;
