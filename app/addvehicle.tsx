import React, { useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TouchableOpacity,
    TextInput,
    Image,
    Alert,
    FlatList,
    StatusBar
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons'; 

// --- DATA ---
const vehicleData = [
    { brand: 'Audi', logoUrl: 'https://i.imgur.com/vU1F2Rb.png', models: ['e-tron GT', 'Q4 e-tron', 'Q8 e-tron'] },
    { brand: 'BMW', logoUrl: 'https://i.imgur.com/uW8sWnT.png', models: ['i4', 'iX', 'i7', 'i5'] },
    { brand: 'BYD', logoUrl: 'https://i.imgur.com/9C8952T.png', models: ['Atto 3', 'Dolphin', 'Seal', 'M6', 'Sealion 7'] },
    { brand: 'Chery', logoUrl: 'https://i.imgur.com/1G3wY4H.png', models: ['Omoda E5', 'Tiggo 8 Pro e+'] },
    { brand: 'Ford', logoUrl: 'https://i.imgur.com/vH0bC8e.png', models: ['Mustang Mach-E'] },
];

// --- REUSABLE COMPONENTS ---

// Accordion Component for the Brand List
const BrandAccordion = ({ brandData, isExpanded, onHeaderPress, onSelectModel }) => {
    return (
        <View className="bg-white rounded-xl shadow-md mb-4 overflow-hidden">
            <TouchableOpacity onPress={onHeaderPress} activeOpacity={0.7} className="flex-row items-center p-4">
                <Image source={{ uri: brandData.logoUrl }} className="w-10 h-10 mr-4" resizeMode="contain" />
                <Text className="text-lg font-semibold text-gray-800">{brandData.brand}</Text>
            </TouchableOpacity>

            {isExpanded && (
                <View className="border-t border-gray-200">
                    {brandData.models.map((model, index) => (
                        // Each model is a TouchableOpacity that triggers the selection
                        <TouchableOpacity 
                            key={index}
                            onPress={() => onSelectModel(model)}
                            className={`py-3 px-5 ${index !== brandData.models.length - 1 ? 'border-b border-gray-100' : ''}`}
                        >
                            <Text className="text-base text-gray-700">{model}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </View>
    );
};

// Detail Row for the Form
const DetailRow = ({ label, value }) => (
    <View className="flex-row justify-between items-center mb-2">
        <Text className="text-gray-500 text-base">{label}</Text>
        <Text className="text-gray-800 font-bold text-base text-right">{value}</Text>
    </View>
);

// Checkbox for the Form
const Checkbox = ({ label, isChecked, onToggle }) => (
    <TouchableOpacity onPress={onToggle} className="flex-row items-center">
        <View className={`w-6 h-6 rounded border-2 justify-center items-center ${isChecked ? 'bg-green-500 border-green-600' : 'bg-white border-gray-300'}`}>
            {isChecked && <MaterialIcons name='check' size={16} color="white" />}
        </View>
        <Text className="ml-3 text-base text-gray-700">{label}</Text>
    </TouchableOpacity>
);


const VehicleListScreen = ({ onVehicleSelect }) => {
    const [expandedBrand, setExpandedBrand] = useState(null);

    const handlePressBrand = (brandName) => {
        setExpandedBrand(prev => prev === brandName ? null : brandName);
    };

    return (
        <>
            <FlatList
                data={vehicleData}
                keyExtractor={(item) => item.brand}
                contentContainerStyle={{ paddingHorizontal: 16 }}
                renderItem={({ item }) => (
                    <BrandAccordion
                        brandData={item}
                        isExpanded={expandedBrand === item.brand}
                        onHeaderPress={() => handlePressBrand(item.brand)}
                        // When a model is selected, call the function passed from the parent
                        onSelectModel={(model) => onVehicleSelect({ brand: item.brand, model: model })}
                    />
                )}
            />
        </>
    );
};

const VehicleFormScreen = ({ selectedVehicle }) => {
    const [registrationNumber, setRegistrationNumber] = useState('');
    const [isDefault, setIsDefault] = useState(false);

    const handleAddVehicle = () => {
        if (!registrationNumber) {
            Alert.alert('Missing Information', 'Please enter a vehicle registration number.');
            return;
        }
        Alert.alert('Vehicle Added', `Model: ${selectedVehicle.brand} ${selectedVehicle.model}\nPlate: ${registrationNumber}`);
        // Add logic to save vehicle
    };
    
    // NOTE: Capacity and Connector data would also be passed in a real app
    const vehicleDetails = {
        ...selectedVehicle,
        capacity: '60.48kWh',
        connector: 'Type 2 (AC)\nCCS 2 (DC)'
    };

    return (
        <>
            <View className="flex-1 p-4">
                <View className="bg-white rounded-2xl shadow-md p-5">
                    <Text className="text-lg font-semibold mb-4 text-gray-800">Car Detail</Text>
                    <DetailRow label="Brand" value={vehicleDetails.brand} />
                    <DetailRow label="Model" value={vehicleDetails.model} />
                    <DetailRow label="Capacity" value={vehicleDetails.capacity} />
                    <DetailRow label="Connector" value={vehicleDetails.connector} />
                </View>
                <View className="mt-8">
                    <Text className="text-lg font-semibold mb-3 text-gray-800">Vehicle Registration Number</Text>
                    <TextInput
                        value={registrationNumber}
                        onChangeText={setRegistrationNumber}
                        placeholder="Enter Vehicle Registration Number"
                        className="bg-white rounded-xl p-4 text-base border border-gray-200"
                    />
                </View>
                <View className="mt-6">
                    <Checkbox label="Set vehicle as default" isChecked={isDefault} onToggle={() => setIsDefault(!isDefault)} />
                </View>
                <View className="flex-1" />
                <TouchableOpacity onPress={handleAddVehicle} className="bg-green-500 rounded-xl p-4 shadow-lg">
                    <Text className="text-white text-center font-bold text-lg">Add Vehicle</Text>
                </TouchableOpacity>
            </View>
        </>
    );
};


// --- MAIN FLOW CONTROLLER ---
const AddVehicleFlow = () => {
    // This state determines which "screen" to show.
    // null = show list, an object = show form with that object's data.
    const [selectedVehicle, setSelectedVehicle] = useState(null);

    const handleVehicleSelect = (vehicle) => {
        console.log("Selected Vehicle:", vehicle);
        setSelectedVehicle(vehicle);
    };

    const handleGoBack = () => {
        setSelectedVehicle(null);
    };

    return (
        <SafeAreaView className='flex-1 bg-gray-100'>
            <StatusBar barStyle="dark-content" />
            {
                // Conditional rendering to simulate navigation
                selectedVehicle ? (
                    <VehicleFormScreen 
                        selectedVehicle={selectedVehicle} 
                        onBackPress={handleGoBack}
                    />
                ) : (
                    <VehicleListScreen 
                        onVehicleSelect={handleVehicleSelect} 
                    />
                )
            }
        </SafeAreaView>
    );
}
export default AddVehicleFlow;