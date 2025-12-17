import React, { useState } from 'react';
import { 
    View, Text, TouchableOpacity, TextInput, Image, Alert, 
    ActivityIndicator, SafeAreaView, ScrollView, StatusBar 
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import apiClient from '~/api/client';

const DetailRow = ({ label, value }) => (
    <View className="flex-row justify-between items-start mb-3">
        <Text className="text-gray-500 text-base">{label}</Text>
        <Text className="text-gray-800 font-bold text-base text-right flex-1 ml-4">{value || '-'}</Text>
    </View>
);

const Checkbox = ({ label, isChecked, onToggle }) => (
    <TouchableOpacity onPress={onToggle} className="flex-row items-center">
        <View className={`w-6 h-6 rounded border justify-center items-center ${isChecked ? 'bg-[#81C784] border-[#4CAF50]' : 'bg-white border-gray-300'}`}>
            {isChecked && <MaterialIcons name='check' size={16} color="white" />}
        </View>
        <Text className="ml-3 text-lg text-black">{label}</Text>
    </TouchableOpacity>
);

const EditVehicle = () => {
    const router = useRouter();
    const params = useLocalSearchParams();

    const vehicle = params.vehicle ? JSON.parse(params.vehicle) : null;

    if (!vehicle) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center">
                <Text>Error: Vehicle data missing.</Text>
                <TouchableOpacity onPress={() => router.back()} className="mt-4">
                    <Text className="text-blue-500">Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const [licensePlate, setLicensePlate] = useState(vehicle.license_plate || vehicle.registration_number || '');
    const [isDefault, setIsDefault] = useState(Boolean(vehicle.is_default));
    const [submitting, setSubmitting] = useState(false);

    const modelName = vehicle.model?.name || 'Unknown Model';
    const brandName = vehicle.model?.brand?.name || 'Unknown Brand';
    const brandLogo = vehicle.model?.brand?.logo_url;
    const capacity = vehicle.model?.battery_capacity;
    const connector = vehicle.model?.connector_type;

    const handleUpdate = async () => {
        if (!licensePlate.trim()) {
            Alert.alert('Missing Information', 'Please enter a license plate.');
            return;
        }

        setSubmitting(true);
        try {
            await apiClient.put(`/vehicles/${vehicle.id}`, {
                license_plate: licensePlate,
                is_default: isDefault
            });

            Alert.alert('Success', 'Vehicle updated successfully!', [
                { text: 'OK', onPress: () => router.back() }
            ]);
        } catch (error) {
            console.error("Update Error:", error);
            const msg = error.response?.data?.message || "Failed to update vehicle.";
            Alert.alert("Error", msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-100">
            <StatusBar barStyle="dark-content" />

            <ScrollView className="flex-1 p-4" keyboardShouldPersistTaps="handled">
                
                <View className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100 mb-6">
                    <Text className="text-lg font-semibold mb-4 text-gray-800">Car Detail</Text>

                    <View className="flex-row items-center mb-6">
                        {brandLogo ? (
                            <Image source={{ uri: brandLogo }} className="w-12 h-12 mr-3" resizeMode="contain" />
                        ) : (
                            <View className="w-12 h-12 bg-gray-100 rounded-full justify-center items-center mr-3">
                                <Text className="font-bold text-gray-500">{brandName.charAt(0)}</Text>
                            </View>
                        )}
                        <View>
                            <Text className="text-xl font-bold text-gray-800">{brandName}</Text>
                            <Text className="text-gray-500">{modelName}</Text>
                        </View>
                    </View>

                    <View className="h-px bg-gray-100 mb-4" />

                    <DetailRow label="Battery Capacity" value={capacity ? `${capacity} kWh` : 'N/A'} />
                    <DetailRow label="Connector Type" value={connector} />
                    
                    <Text className="text-xs text-gray-400 mt-2 italic">
                        * Car model details cannot be changed. To change the model, please add a new vehicle.
                    </Text>
                </View>

                <View className="mb-6">
                    <Text className="text-lg font-semibold mb-3 text-gray-800">License Plate Number</Text>
                    <TextInput
                        value={licensePlate}
                        onChangeText={setLicensePlate}
                        placeholder="e.g. WB 1234 X"
                        placeholderTextColor="#aaa"
                        autoCapitalize="characters"
                        className="bg-white rounded-xl p-4 text-lg border border-gray-300 text-gray-800"
                    />
                </View>

                <View className="mb-6">
                    <Checkbox 
                        label="Set vehicle as default" 
                        isChecked={isDefault} 
                        onToggle={() => setIsDefault(!isDefault)} 
                    />
                </View>

            </ScrollView>

            <View className="p-4 bg-white border-t border-gray-100">
                <TouchableOpacity
                    onPress={handleUpdate}
                    disabled={submitting}
                    className={`rounded-xl p-4 shadow-sm items-center ${submitting ? 'bg-green-300' : 'bg-[#81C784]'}`}
                >
                    {submitting ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white text-center font-bold text-lg">Save Changes</Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

export default EditVehicle;