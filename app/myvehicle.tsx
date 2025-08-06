import React, { useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    StatusBar,
    Image,
    Alert
} from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome6';
import { router } from 'expo-router';



const userVehicles = [
    {
        id: 'v1',
        name: 'Xiaomi SU7 Max',
        plate: 'SYA 9626',
        specs: '101 kWh (Type 2 (AC), CCS 2 (DC))',
        imageUrl: 'https://mi-home.pl/cdn/shop/files/SU7-1600px_1.png?v=1704877718' // Replace with a real car image URL
    },
    {
        id: 'v2',
        name: 'BYD Seal',
        plate: 'EV 1234',
        specs: '82.5 kWh (Type 2 (AC), CCS 2 (DC))',
        imageUrl: 'https://mi-home.pl/cdn/shop/files/SU7-1600px_1.png?v=1704877718' // Replace with a real car image URL
    }
];

const VehicleCard = ({ vehicle, isSelected, onPress }) => {
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            className={`bg-white rounded-2xl p-4 shadow-md flex-row items-center mb-4 border-2 ${isSelected ? 'border-green-500' : 'border-transparent'}`}
        >
            {/* Vehicle Image */}
            <Image
                source={{ uri: vehicle.imageUrl }}
                className="w-24 h-16"
                resizeMode="contain"
            />

            {/* Vehicle Details */}
            <View className="ml-4 flex-1">
                <Text className="text-lg font-bold text-gray-800">{vehicle.name}</Text>
                <Text className="text-base text-gray-600 mt-1">{vehicle.plate}</Text>
                <Text className="text-xs text-gray-400 mt-1">{vehicle.specs}</Text>
            </View>
        </TouchableOpacity>
    );
};

const MyVehicle = () => {
    const [selectedVehicleId, setSelectedVehicleId] = useState('v1');

    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8 }}>
                {userVehicles.map((vehicle) => (
                    <VehicleCard
                        key={vehicle.id}
                        vehicle={vehicle}
                        isSelected={selectedVehicleId === vehicle.id}
                        onPress={() => setSelectedVehicleId(vehicle.id)}
                    />
                ))}

                <TouchableOpacity
                    onPress={() => router.push({ pathname: "addvehicle" })}
                    activeOpacity={0.7}
                    className="bg-white rounded-2xl p-4 shadow-md flex-col items-center justify-center mt-4 h-32 border-2 border-dashed border-gray-300"
                >
                    <View className="w-12 h-12 bg-gray-100 rounded-full justify-center items-center">
                        <Icon name="circle-plus" size={28} color="#555" />
                    </View>
                    <Text className="text-gray-600 font-semibold mt-2">Add Vehicles</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );

}

export default MyVehicle;