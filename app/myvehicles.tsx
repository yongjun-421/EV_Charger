import React, { useCallback, useState, useRef } from 'react';
import {
    SafeAreaView, View, Text, TouchableOpacity, ScrollView,
    ActivityIndicator, Image, RefreshControl, Alert
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Swipeable from 'react-native-gesture-handler/Swipeable';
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
        imageUrl: vehicle.model?.image_url || null
    };
};

const VehicleCard = ({ vehicle, isSelected, isSelectionMode, onPress, onSetDefault, onDelete, removing }) => {
    const data = getVehicleDisplayData(vehicle);
    const swipeableRef = useRef(null);

    const closeSwipe = () => {
        swipeableRef.current?.close();
    };

    const renderLeftActions = () => {
        if (vehicle.is_default) return null;
        return (
            <View className="flex-row items-center mr-2">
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
        <View className={`bg-white p-4 flex-row items-center border-2 ${isSelectionMode ? 'rounded-2xl mb-4 shadow-lg' : 'rounded-t-2xl'}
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
        <View className="bg-white rounded-2xl shadow-lg mb-4">
            <Swipeable ref={swipeableRef} renderLeftActions={renderLeftActions} friction={2} leftThreshold={40}>
                <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
                    {CardContent}
                </TouchableOpacity>
            </Swipeable>
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Remove vehicle ${data.plate}`}
                disabled={removing}
                onPress={() => { closeSwipe(); onDelete(vehicle); }}
                className="flex-row items-center self-end px-4 py-3"
            >
                <MaterialIcons name="delete-outline" size={20} color="#B91C1C" />
                <Text className="ml-2 font-semibold text-red-700">{removing ? 'Removing…' : 'Remove vehicle'}</Text>
            </TouchableOpacity>
        </View>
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
    const [loadError, setLoadError] = useState('');
    const [removingId, setRemovingId] = useState(null);
    const loadRequest = useRef(0);

    const fetchVehicles = async () => {
        const request = ++loadRequest.current;
        setLoadError('');
        try {
            const response = await apiClient.get('/vehicles');
            if (request !== loadRequest.current) return;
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
            if (request === loadRequest.current) setLoadError('Could not load vehicles. Pull down to retry.');
        } finally {
            if (request === loadRequest.current) {
                setIsLoading(false);
                setRefreshing(false);
            }
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchVehicles();
        }, [])
    );

    const handlePress = (vehicle) => {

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

        } else {
            router.push({
                pathname: "/editvehicle",
                params: { vehicle: JSON.stringify(vehicle) }
            });
        }
    };

    const handleSetDefault = async (id) => {
        console.log("Setting default vehicle:", id);
        try {
            await apiClient.post(`/vehicles/${id}/set-default`);
            Alert.alert("Success", "Default vehicle updated.");
            fetchVehicles();
        } catch (error) {
            Alert.alert("Error", error.response?.data?.message || "Failed to update default vehicle.");
        }
    };

    const handleDelete = (vehicle) => {
        if (removingId !== null) return;
        const { id } = vehicle;
        const { fullName, plate } = getVehicleDisplayData(vehicle);
        Alert.alert("Remove vehicle", `Remove ${fullName} (${plate}) from My Vehicles?`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Remove", style: "destructive",
                onPress: async () => {
                    setRemovingId(id);
                    try {
                        await apiClient.delete(`/vehicles/${id}`);
                        setVehicles(prev => prev.filter(v => v.id !== id));
                        await fetchVehicles();
                    } catch (error) {
                        Alert.alert("Could not remove vehicle", error.response?.data?.message || "Please try again.");
                    } finally {
                        setRemovingId(null);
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
                        {!!loadError && <Text className="text-amber-800 mb-4 px-4">{loadError}</Text>}

                        {!isSelection && vehicles.length > 1 && (
                            <Text className="text-gray-400 text-xs mb-4 px-4">
                                Swipe right to set a default vehicle.
                            </Text>
                        )}

                        {vehicles.length === 0 && (
                            <View className="items-center mt-10">
                                <MaterialIcons name="directions-car" size={60} color="#E0E0E0" />
                                <Text className="text-gray-400 mt-2">{loadError ? 'Vehicles are currently unavailable.' : 'No vehicles found.'}</Text>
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
                                removing={removingId === vehicle.id}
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
