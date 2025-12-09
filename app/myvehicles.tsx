import React, { useEffect, useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Image, RefreshControl, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons'; // Changed to Expo standard icons
import { router, useLocalSearchParams } from 'expo-router';
import apiClient from '~/api/client';
// import { useAuth } from '~/context/AuthContext';

// --- 1. Robust Helper to display data ---
const getVehicleDisplayData = (vehicle) => {
    // Debug: Ensure we aren't crashing on null objects
    if (!vehicle) return { fullName: 'Unknown', plate: '---', specs: '', imageUrl: null };

    const brandName = vehicle.model?.brand?.name || '';
    const modelName = vehicle.model?.name || 'Unknown Model';
    const capacity = vehicle.model?.battery_capacity;
    const connector = vehicle.model?.connector_type;

    return {
        fullName: `${brandName} ${modelName}`.trim(),
        plate: vehicle.license_plate || vehicle.registration_number || 'No Plate',
        specs: `${capacity ? parseFloat(capacity).toFixed(0) + ' kWh' : ''} ${connector ? `(${connector})` : ''}`.trim(),
        // Use a generic car icon if image is null
        imageUrl: vehicle.model?.image_url || 'https://cdn-icons-png.flaticon.com/512/3202/3202926.png'
    };
};

// --- 2. The Card Component ---
const VehicleCard = ({ vehicle, isSelected, onPress }) => {
    const data = getVehicleDisplayData(vehicle);

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            className={`bg-white rounded-2xl p-4 shadow-sm flex-row items-center mb-4 border-2 ${isSelected ? 'border-green-500' : 'border-transparent'}`}
        >
            <Image
                source={{ uri: data.imageUrl }}
                className="w-24 h-16"
                resizeMode="contain"
            />
            <View className="ml-4 flex-1">
                <Text className="text-lg font-bold text-gray-800">
                    {data.fullName}
                </Text>
                <View className="bg-gray-100 self-start px-2 py-0.5 rounded-md mt-1">
                    <Text className="text-sm font-bold text-gray-700">
                        {data.plate}
                    </Text>
                </View>
                <Text className="text-xs text-gray-400 mt-2">
                    {data.specs}
                </Text>
            </View>
            {isSelected && (
                <View className="bg-green-500 rounded-full p-1 ml-2">
                    <MaterialIcons name="check" size={16} color="white" />
                </View>
            )}
        </TouchableOpacity>
    );
};

const MyVehicle = () => {
    // const { token } = useAuth(); // Token is used inside apiClient headers automatically, but good to trigger effect
    const { token } = useAuth();
    
    // Get parameters from TripPlanner (if any)
    const { selectionMode } = useLocalSearchParams();
    
    const [vehicles, setVehicles] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedVehicleId, setSelectedVehicleId] = useState(null);

    const fetchVehicles = async () => {
        try {
            console.log("Fetching vehicles...");
            const response = await apiClient.get('/vehicles');
            
            // LOG THE DATA TO DEBUG
            console.log("Vehicle Response:", JSON.stringify(response.data, null, 2));

            // Handle different Laravel response structures (paginated vs non-paginated)
            let vehicleList = [];
            if (Array.isArray(response.data)) {
                vehicleList = response.data;
            } else if (response.data && Array.isArray(response.data.data)) {
                vehicleList = response.data.data;
            } else {
                console.warn("Unexpected API structure");
            }

            setVehicles(vehicleList);

            // If in selection mode, maybe auto-select the first one if none selected
            if (vehicleList.length > 0 && !selectedVehicleId) {
                // Check if any is default
                const def = vehicleList.find(v => v.is_default);
                setSelectedVehicleId(def ? def.id : vehicleList[0].id);
            }

        } catch (error) {
            console.error("Failed to fetch vehicles", error);
            Alert.alert("Error", "Could not load vehicles.");
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchVehicles();
    }, []);

    const handlePress = (vehicle) => {
        setSelectedVehicleId(vehicle.id);

        // LOGIC: If we opened this screen to Select a vehicle (from Trip Planner)
        if (selectionMode === "true") {
            const vehicleToReturn = {
                id: vehicle.id,
                license_plate: vehicle.license_plate,
                model: {
                    name: vehicle.model?.name,
                    battery_capacity: vehicle.model?.battery_capacity
                }
            };

            // Go back to Trip Planner with the data
            router.navigate({
                pathname: "tripPlanner", // Ensure this matches your Tabs/File structure
                params: { 
                    selectedVehicle: JSON.stringify(vehicleToReturn) 
                }
            });
        }
    };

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
        <SafeAreaView className='flex-1 bg-gray-100'>
            <ScrollView
                contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Header Text */}
                <Text className="text-2xl font-bold text-gray-800 mb-4">
                    {selectionMode === "true" ? "Select Vehicle" : "My Vehicles"}
                </Text>

                {/* Empty State */}
                {vehicles.length === 0 && !isLoading && (
                    <Text className="text-center text-gray-500 mt-10">No vehicles found.</Text>
                )}

                {/* List */}
                {vehicles.map((vehicle) => (
                    <VehicleCard
                        key={vehicle.id}
                        vehicle={vehicle}
                        isSelected={selectedVehicleId === vehicle.id}
                        onPress={() => handlePress(vehicle)}
                    />
                ))}

                {/* Add New Button */}
                <TouchableOpacity
                    onPress={() => router.push("/addvehicle")}
                    className="bg-white rounded-2xl p-4 shadow-sm flex-col items-center justify-center mt-2 h-32 border-2 border-dashed border-gray-300"
                >
                    <View className="w-12 h-12 bg-gray-100 rounded-full justify-center items-center mb-2">
                        <MaterialIcons name="add" size={24} color="#555" />
                    </View>
                    <Text className="text-gray-600 font-semibold">Add New Vehicle</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
};

export default MyVehicle;