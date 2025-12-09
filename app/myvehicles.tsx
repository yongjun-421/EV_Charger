import React, { useEffect, useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Image, RefreshControl } from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome6';
import { router } from 'expo-router';
import apiClient from '~/api/client';
// import { useAuth } from '~/context/AuthContext';

// 1. Helper to format the display data safely
const getVehicleDisplayData = (vehicle) => {
    // Safely access nested properties using optional chaining (?.)
    const brandName = vehicle.model?.brand?.name || '';
    const modelName = vehicle.model?.name || 'Unknown Model';
    const capacity = vehicle.model?.battery_capacity;
    const connector = vehicle.model?.connector_type;

    return {
        // e.g. "Tesla Model 3"
        fullName: `${brandName} ${modelName}`.trim(),

        // e.g. "ABC 1234" (Matches your DB column 'license_plate')
        plate: vehicle.license_plate || vehicle.registration_number || 'No Plate',

        // e.g. "82.5 kWh (Type 2)"
        specs: `${capacity ? capacity + ' kWh' : ''} ${connector ? `(${connector})` : ''}`.trim(),

        // Use model image or a default fallback
        imageUrl: vehicle.model?.image_url || 'https://cdn-icons-png.flaticon.com/512/3202/3202926.png'
    };
};

const VehicleCard = ({ vehicle, isSelected, onPress }) => {
    const data = getVehicleDisplayData(vehicle);

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            className={`bg-white rounded-2xl p-4 shadow-sm flex-row items-center mb-4 border-2 ${isSelected ? 'border-green-500' : 'border-transparent'}`}
        >
            {/* Vehicle Image */}
            <Image
                source={{ uri: data.imageUrl }}
                className="w-24 h-16"
                resizeMode="contain"
            />

            {/* Vehicle Details */}
            <View className="ml-4 flex-1">
                <Text className="text-lg font-bold text-gray-800">
                    {data.fullName}
                </Text>

                {/* License Plate Badge */}
                <View className="bg-gray-100 self-start px-2 py-0.5 rounded-md mt-1">
                    <Text className="text-sm font-bold text-gray-700">
                        {data.plate}
                    </Text>
                </View>

                {/* Specs */}
                <Text className="text-xs text-gray-400 mt-2">
                    {data.specs || 'Specs unavailable'}
                </Text>
            </View>

            {/* Selection Checkmark (Optional visual cue) */}
            {isSelected && (
                <View className="bg-green-500 rounded-full p-1 ml-2">
                    <Icon name="check" size={12} color="white" />
                </View>
            )}
        </TouchableOpacity>
    );
};

const MyVehicle = () => {
    // const { token } = useAuth(); // Token is used inside apiClient headers automatically, but good to trigger effect
    const [vehicles, setVehicles] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedVehicleId, setSelectedVehicleId] = useState(null);

    const fetchVehicles = async () => {
        try {
            const response = await apiClient.get('/vehicles');
            // Support both wrapper formats (data.data or direct array)
            const vehicleList = response.data.data || response.data || [];

            setVehicles(vehicleList);

            // If we have vehicles and none is selected, select the first one
            if (vehicleList.length > 0 && !selectedVehicleId) {
                setSelectedVehicleId(vehicleList[0].id);
            }
        } catch (error) {
            console.error("Failed to fetch vehicles", error);
            console.log("Error details:", error.response?.data || error.message);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    // Initial load
    useEffect(() => {
        fetchVehicles();
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        fetchVehicles();
    };

    if (isLoading) {
        return (
            <View className="flex-1 justify-center items-center bg-gray-100">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            <ScrollView
                contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* List from API */}
                {vehicles.map((vehicle) => (
                    <VehicleCard
                        key={vehicle.id}
                        vehicle={vehicle} // Pass the raw vehicle object
                        isSelected={selectedVehicleId === vehicle.id}
                        onPress={() => setSelectedVehicleId(vehicle.id)}
                    />
                ))}

                {/* Add New Button */}
                <TouchableOpacity
                    onPress={() => router.push("/addvehicle")}
                    activeOpacity={0.7}
                    className="bg-white rounded-2xl p-4 shadow-sm flex-col items-center justify-center mt-2 h-32 border-2 border-dashed border-gray-300"
                >
                    <View className="w-12 h-12 bg-gray-100 rounded-full justify-center items-center mb-2">
                        <Icon name="plus" size={24} color="#555" />
                    </View>
                    <Text className="text-gray-600 font-semibold">Add New Vehicle</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );

};
export default MyVehicle;