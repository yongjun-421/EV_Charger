import React, { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, View, Text, TouchableOpacity, TextInput, Image, Alert, FlatList, StatusBar, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { useRouter } from 'expo-router';

// --- MAIN CONTAINER ---
const AddVehicle = () => {
    const router = useRouter();
    const [selectedModel, setSelectedModel] = useState(null);

    const handleModelSelect = (brand, model) => {
        // We save the brand info here so we can display it on the next screen
        setSelectedModel({ ...model, brandName: brand.name, brandLogo: brand.logo_url });
    };

    const handleGoBack = () => {
        setSelectedModel(null);
    };

    return (
        <SafeAreaView className='flex-1 bg-gray-100'>
            <StatusBar barStyle="dark-content" />
            {selectedModel ? (
                <VehicleFormScreen
                    selectedModel={selectedModel}
                    onBackPress={handleGoBack}
                    router={router}
                />
            ) : (
                <VehicleListScreen
                    onModelSelect={handleModelSelect}
                />
            )}
        </SafeAreaView>
    );
}
export default AddVehicle;



const BrandAccordion = ({ brand, isExpanded, onToggle, onSelectModel }) => {
    const [models, setModels] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        if (isExpanded && !loaded) {
            fetchModels();
        }
    }, [isExpanded]);

    const fetchModels = async () => {
        setLoading(true);
        try {
            const response = await apiClient.get(`/vehicle-models/${brand.id}`);
            setModels(response.data.data);
            setLoaded(true);
        } catch (error) {
            console.error("Error fetching models", error);
        } finally {
            setLoading(false);
        }
    }

    return (
        <View className="bg-white rounded-xl shadow-md mb-4 overflow-hidden">
            <TouchableOpacity onPress={onToggle} activeOpacity={0.7} className="flex-row items-center p-4">
                {/* Handle case where logo might be null */}
                {brand.logo_url ? (
                    <Image source={{ uri: brand.logo_url }} className="w-10 h-10 mr-4" resizeMode="contain" />
                ) : (
                    <View className="w-10 h-10 mr-4 bg-gray-100 rounded-full justify-center items-center">
                        <Text className="text-gray-500 font-bold">{brand.name.charAt(0)}</Text>
                    </View>
                )}
                <Text className="text-lg font-semibold text-gray-800">{brand.name}</Text>
            </TouchableOpacity>

            {isExpanded && (
                <View className="border-t border-gray-200 bg-gray-50">
                    {loading ? (
                        <View className="p-4">
                            <ActivityIndicator size="small" color="#4CAF50" />
                        </View>
                    ) : models.length === 0 ? (
                        <View className="p-4">
                            <Text className="text-gray-400 text-center">No models found.</Text>
                        </View>
                    ) : (
                        models.map((model) => (
                            <TouchableOpacity
                                key={model.id}
                                onPress={() => onSelectModel(brand, model)}
                                className="py-3 px-5 flex-row justify-between items-center border-b border-gray-200"
                            >
                                <View>
                                    <Text className="text-base text-gray-700 font-medium">{model.name}</Text>
                                    <Text className="text-xs text-gray-400">{model.year ? `Year ${model.year}` : ''}</Text>
                                </View>
                                <MaterialIcons name="chevron-right" size={20} color="#ccc" />
                            </TouchableOpacity>
                        ))
                    )}
                </View>
            )}
        </View>
    );
};

// --- COMPONENT: LIST SCREEN ---
const VehicleListScreen = ({ onModelSelect }) => {
    const [brands, setBrands] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedBrandId, setExpandedBrandId] = useState(null);

    useEffect(() => {
        const fetchBrands = async () => {
            try {
                const response = await apiClient.get('/vehicle-brands');
                setBrands(response.data.data);
            } catch (error) {
                Alert.alert("Error", "Failed to load vehicle brands");
            } finally {
                setLoading(false);
            }
        };
        fetchBrands();
    }, []);

    const handleToggle = (id) => {
        setExpandedBrandId(prev => prev === id ? null : id);
    };

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    return (
        <View className="flex-1">
            <View className="p-4 pb-2">
                <Text className="text-xl font-bold text-gray-800">Select Your Vehicle</Text>
                <Text className="text-gray-500">Choose a brand to see available models</Text>
            </View>

            <FlatList
                data={brands}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={{ padding: 16 }}
                renderItem={({ item }) => (
                    <BrandAccordion
                        brand={item} // We pass 'item' as 'brand' prop here
                        isExpanded={expandedBrandId === item.id}
                        onToggle={() => handleToggle(item.id)}
                        onSelectModel={onModelSelect}
                    />
                )}
            />
        </View>
    );
};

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


// --- COMPONENT: FORM SCREEN ---
const VehicleFormScreen = ({ selectedModel, onBackPress, router }) => {
    const [license_plate, setLicensePlate] = useState('');
    const [isDefault, setIsDefault] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleAddVehicle = async () => {
        if (!license_plate.trim()) {
            Alert.alert('Missing Information', 'Please enter a vehicle registration number.');
            return;
        }
        setSubmitting(true);
        // setTimeout(() => { setSubmitting(false); }, 1000);

        try {
            await apiClient.post('/addvehicle', {
                model_id: selectedModel.id,
                license_plate: license_plate,
                is_default: isDefault ? 1 : 0,
            });

            Alert.alert('Success', 'Vehicle added successfully!', [
                { text: 'OK', onPress: () => router.back() }
            ]);
        } catch (error) {
            console.error(error);
            const msg = error.response?.data?.message || "Failed to add vehicle.";
            Alert.alert("Error", msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <View className="flex-1">
            <View className="flex-row items-center p-4 border-b border-gray-200 bg-white">
                <TouchableOpacity onPress={onBackPress} className="mr-4">
                    <MaterialIcons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <Text className="text-xl font-bold text-gray-800">Add Details</Text>
            </View>

            <ScrollView className="flex-1 p-4" keyboardShouldPersistTaps="handled">
                <View className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                    <Text className="text-lg font-semibold mb-4 text-gray-800">Car Detail</Text>

                    <View className="flex-row items-center mb-6">
                        {/* Display Logo safely */}
                        {selectedModel.brandLogo ? (
                            <Image source={{ uri: selectedModel.brandLogo }} className="w-12 h-12 mr-3" resizeMode="contain" />
                        ) : null}
                        <View>
                            <Text className="text-xl font-bold text-gray-800">{selectedModel.brandName}</Text>
                            <Text className="text-gray-500">{selectedModel.name}</Text>
                        </View>
                    </View>

                    <View className="h-px bg-gray-100 mb-4" />

                    <DetailRow label="Battery Capacity" value={selectedModel.battery_capacity ? `${selectedModel.battery_capacity} kWh` : 'N/A'} />
                    <DetailRow label="Connector Type" value={selectedModel.connector_type} />
                </View>

                <View className="mt-8">
                    <Text className="text-lg font-semibold mb-3 text-gray-800">License Plate Number</Text>
                    <TextInput
                        value={license_plate}
                        onChangeText={setLicensePlate}
                        placeholder="e.g. WB 1234 X"
                        placeholderTextColor="#aaa"
                        autoCapitalize="characters"
                        className="bg-white rounded-xl p-4 text-lg border border-gray-300  text-gray-800"
                    />
                </View>

                <View className="mt-6">
                    <Checkbox label="Set vehicle as default" isChecked={isDefault} onToggle={() => setIsDefault(!isDefault)} />
                </View>
            </ScrollView>


            {/* TODO Button Pressed Height Changing */}
            <View className="p-4 bg-white border-t border-gray-100">
                <TouchableOpacity
                    onPress={handleAddVehicle}
                    disabled={submitting}
                    className={`rounded-xl p-4 shadow-sm items-center ${submitting ? 'bg-green-300' : 'bg-[#81C784]'}`}
                >
                    {submitting ? (
                        <ActivityIndicator className="text-white text-center font-bold text-lg" />
                    ) : (
                        <Text className="text-white text-center font-bold text-lg">Add Vehicle</Text>
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
};