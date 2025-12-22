//Latest
import React, { useCallback, useState, useRef, use } from 'react';
import {
    SafeAreaView, View, Text, TouchableOpacity, ScrollView,
    ActivityIndicator, Image, RefreshControl, Alert, Animated
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import apiClient from '~/api/client';

const PLACEHOLDER_IMAGE = require('../assets/car_placeholder.png');


const getVehicleDisplayData = (vehicle) => {
    if (!vehicle) return { fullName: 'Unknown', plate: '---', specs: '', imageUrl: null };

    const brandName = vehicle.model?.brand?.name || '';
    const modelName = vehicle.model?.name || 'Unknown Model';
    const capacity = vehicle.model?.battery_capacity;
    const connector = vehicle.model?.connector_type;

    return {
        fullName: `${brandName} ${modelName}`.trim(),
        plate: vehicle.license_plate || vehicle.registration_number || 'No Plate',
        specs: `${capacity ? parseFloat(capacity).toFixed(0) + ' kWh' : ''} ${connector ? `(${connector})` : ''}`.trim(),
        // 2. Return the remote URL or null (don't return the flaticon string here anymore)
        imageUrl: vehicle.model?.image_url || null
    };
};

// --- The Swipeable Card Component ---
const VehicleCard = ({ vehicle, isSelected, isSelectionMode, onPress, onSetDefault, onDelete }) => {
    const data = getVehicleDisplayData(vehicle);
    const swipeableRef = useRef(null);

    const closeSwipe = () => {
        swipeableRef.current?.close();
    };

    // ... (renderRightActions and renderLeftActions remain the same) ...
    const renderRightActions = (progress, dragX) => {
        return (
            <View className="flex-row items-center mb-4 ml-2">
                <TouchableOpacity
                    onPress={() => { closeSwipe(); onDelete(vehicle.id); }}
                    className="bg-red-500 justify-center items-center w-24 h-full rounded-xl shadow-sm"
                >
                    <MaterialIcons name="delete" size={24} color="white" />
                    <Text className="text-white text-xs font-bold mt-1">Delete</Text>
                </TouchableOpacity>
            </View>
        );
    };

    const renderLeftActions = (progress, dragX) => {
        if (vehicle.is_default) return null;
        return (
            <View className="flex-row items-center mb-4 mr-2">
                <TouchableOpacity
                    onPress={() => { closeSwipe(); onSetDefault(vehicle.id); }}
                    className="bg-blue-500 justify-center items-center w-24 h-full rounded-xl shadow-sm"
                >
                    <MaterialIcons name="star" size={24} color="white" />
                    <Text className="text-white text-xs font-bold mt-1">Default</Text>
                </TouchableOpacity>
            </View>
        );
    };

    const CardContent = (
        <View className={`bg-white rounded-2xl p-4 shadow-lg flex-row items-center mb-4 border-2 
            ${isSelected ? 'border-green-500 bg-green-50' : 'border-transparent'}`}
        >
            {isSelectionMode && (
                <View className="mr-3">
                    <MaterialIcons
                        name={isSelected ? "radio-button-checked" : "radio-button-unchecked"}
                        size={24}
                        color={isSelected ? "#4CAF50" : "#BDBDBD"}
                    />
                </View>
            )}
            <Image
                source={data.imageUrl ? { uri: data.imageUrl } : PLACEHOLDER_IMAGE}
                className="w-24 h-16"
                resizeMode="contain"
            />

            <View className="ml-4 flex-1">
                <View className="flex-row items-center justify-between">
                    <Text className="text-lg font-bold text-gray-800 flex-1 mr-2" numberOfLines={1}>
                        {data.fullName}
                    </Text>

                </View>

                <View className="bg-gray-100 self-start px-2 py-0.5 rounded-md mt-1">
                    <Text className="text-sm font-bold text-gray-700">
                        {data.plate}
                    </Text>
                </View>
                <Text className="text-xs text-gray-400 mt-2">
                    {data.specs}
                </Text>
            </View>
            {vehicle.is_default ? (
                <View className="bg-green-100 px-2 py-1 rounded">
                    <Text className="text-green-700 text-[10px] font-bold">DEFAULT</Text>
                </View>
            ) : null}

            {!isSelectionMode && (
                <MaterialIcons name="chevron-right" size={24} color="#ccc" />
            )}
        </View>
    );

    if (isSelectionMode) {
        return (
            <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
                {CardContent}
            </TouchableOpacity>
        );
    }

    return (
        <Swipeable
            ref={swipeableRef}
            renderRightActions={renderRightActions}
            renderLeftActions={renderLeftActions}
            friction={2}
            rightThreshold={40}
        >
            <TouchableOpacity className='' onPress={onPress} activeOpacity={0.9}>
                {CardContent}
            </TouchableOpacity>
        </Swipeable>
    );
};

const MyVehicle = () => {
    const params = useLocalSearchParams();
    const { selectionMode, returnPath, chargerId, currentVehicleId } = params;
    const isSelection = selectionMode === "true";

    const [vehicles, setVehicles] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedVehicleId, setSelectedVehicleId] = useState(null);

    const fetchVehicles = async () => {
        try {
            const response = await apiClient.get('/vehicles');
            let vehicleList = response.data.data || [];
            vehicleList.sort((a, b) => (b.is_default ? 1 : 0) - (a.is_default ? 1 : 0));
            setVehicles(vehicleList);

            if (isSelection && !selectedVehicleId) {
                if (currentVehicleId) {
                    const preSelected = vehicleList.find(v => v.id.toString() === currentVehicleId.toString());
                    if (preSelected) {
                        setSelectedVehicleId(preSelected.id);
                        return;
                    }
                }

                if (vehicleList.length > 0) {
                    const def = vehicleList.find(v => v.is_default) || vehicleList[0];
                    setSelectedVehicleId(def.id);
                }
            }
        } catch (error) {
            console.error("Fetch vehicles error", error);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchVehicles();
        }, [])
    );

    const handlePress = (vehicle) => {
        console.log("Vehicle pressed:", vehicle);
        console.log("Returning to",returnPath);
        if (isSelection) {
            setSelectedVehicleId(vehicle.id);
            const targetPath = returnPath || "/tripPlanner";
            router.dismissTo({
                pathname: targetPath,
                params: {
                    selectedVehicle: JSON.stringify(vehicle), 
                    chargerId: chargerId 
                }
            });
            // setSelectedVehicleId(vehicle.id);

            // const vehicleToReturn = {
            //     id: vehicle.id,
            //     license_plate: vehicle.license_plate,
            //     model: {
            //         name: vehicle.model?.name,
            //         battery_capacity: vehicle.model?.battery_capacity,
            //         image_url: vehicle.model?.image_url
            //     },
            // };
            // const targetPath = returnPath || "tripPlanner";

            // console.log("Returning to:", targetPath);
            // console.log("Selecting vehicle:", vehicleToReturn.license_plate);

            // router.navigate({
            //     pathname: targetPath,
            //     params: {
            //         selectedVehicle: JSON.stringify(vehicleToReturn),
            //         chargerId: chargerId,
            //     }
            // });
        } else {
            router.push({
                pathname: "/editvehicle",
                params: { vehicle: JSON.stringify(vehicle) }
            });
        }
    };

    const handleSetDefault = async (id) => {
        try {
            await apiClient.post(`/vehicles/${id}/set-default`);
            Alert.alert("Success", "Default vehicle updated.");
            fetchVehicles();
        } catch (error) {
            Alert.alert("Error", "Failed to update default vehicle.");
        }
    };

    const handleDelete = (id) => {
        Alert.alert("Delete Vehicle", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete", style: "destructive",
                onPress: async () => {
                    try {
                        await apiClient.delete(`/vehicles/${id}`);
                        setVehicles(prev => prev.filter(v => v.id !== id));
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete vehicle.");
                    }
                }
            }
        ]);
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchVehicles();
    };

    if (isLoading) {
        return (
            <View className="flex-1 justify-center items-center bg-gray-100">
                <ActivityIndicator size="large" color="#4CAF50" />
                <Text className="mt-2 text-gray-500">Loading vehicles...</Text>
            </View>
        );
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaView className='flex-1 bg-gray-100'>
                <ScrollView
                    contentContainerStyle={{ paddingBottom: 100 }}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                >
                    <View className='p-4 '>
                        <Text className="text-2xl font-bold text-gray-800 mb-2 px-4">
                            {isSelection ? "Select Vehicle" : "My Vehicles"}
                        </Text>

                        {!isSelection && (
                            <Text className="text-gray-400 text-xs mb-4 px-4">
                                Swipe left to delete, right to set default.
                            </Text>
                        )}

                        {vehicles.length === 0 && (
                            <View className="items-center mt-10">
                                <MaterialIcons name="directions-car" size={60} color="#E0E0E0" />
                                <Text className="text-gray-400 mt-2">No vehicles found.</Text>
                            </View>
                        )}

                        {vehicles.map((vehicle) => (
                            <VehicleCard
                                key={vehicle.id}
                                vehicle={vehicle}
                                isSelectionMode={isSelection}
                                isSelected={selectedVehicleId === vehicle.id}
                                onPress={() => handlePress(vehicle)}
                                onSetDefault={handleSetDefault}
                                onDelete={handleDelete}
                            />
                        ))}

                        <TouchableOpacity
                            onPress={() => router.push("/addvehicle")}
                            className="bg-white rounded-2xl p-4 shadow-lg flex-col items-center justify-center border border-gray-300 active:bg-gray-50"
                        >
                            <View className="w-12 h-12 bg-gray-100 rounded-full justify-center items-center mb-2">
                                <MaterialIcons name="add" size={24} color="#555" />
                            </View>
                            <Text className="text-gray-600 font-semibold">Add New Vehicle</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </GestureHandlerRootView>
    );
};

export default MyVehicle;