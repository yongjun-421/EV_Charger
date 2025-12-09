import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { getBrands, getModelsByBrand, addVehicle } from '../services/VehicleService';

export const useVehicleViewModel = () => {
    // STATE
    const [brands, setBrands] = useState([]);
    const [modelsByBrand, setModelsByBrand] = useState({}); 
    const [isLoadingBrands, setIsLoadingBrands] = useState(true);
    const [isLoadingModels, setIsLoadingModels] = useState(null); 
    const [expandedBrandId, setExpandedBrandId] = useState(null);
    const [selectedVehicle, setSelectedVehicle] = useState(null); 
    const [licensePlate, setLicensePlate] = useState('');
    const [isDefault, setIsDefault] = useState(false);

    useEffect(() => {
        const fetchBrands = async () => {
            try {
                const fetchedBrands = await getBrands();
                setBrands(fetchedBrands);
            } catch (error) {
                Alert.alert('Error', error.message);
            } finally {
                setIsLoadingBrands(false);
            }
        };
        fetchBrands();
    }, []);

    // LOGIC / ACTIONS
    const handleBrandPress = useCallback(async (brandId) => {
        const newExpandedId = expandedBrandId === brandId ? null : brandId;
        setExpandedBrandId(newExpandedId);

        // Fetch models only if expanding and they haven't been fetched before
        if (newExpandedId && !modelsByBrand[brandId]) {
            try {
                setIsLoadingModels(brandId);
                const fetchedModels = await getModelsByBrand(brandId);
                setModelsByBrand(prev => ({ ...prev, [brandId]: fetchedModels }));
            } catch (error) {
                Alert.alert('Error', error.message);
                setExpandedBrandId(null); // Close accordion on error
            } finally {
                setIsLoadingModels(null);
            }
        }
    }, [expandedBrandId, modelsByBrand]);

    const handleModelSelect = (brand, model) => {
        setSelectedVehicle({ brand, model });
    };

    const handleGoBack = () => {
        setSelectedVehicle(null);
        setLicensePlate('');
        setIsDefault(false);
    };

    const handleAddVehicle = async () => {
        if (!licensePlate.trim()) {
            Alert.alert('Missing Information', 'Please enter a vehicle registration number.');
            return;
        }

        const vehicleData = {
            // IMPORTANT: Replace '1' with the actual authenticated user's ID
            member_id: 1, 
            model_id: selectedVehicle.model.id,
            license_plate: licensePlate,
        };

        try {
            await addVehicle(vehicleData);
            Alert.alert(
                'Success!',
                `Your ${selectedVehicle.brand.name} ${selectedVehicle.model.name} has been added.`,
                [{ text: 'OK', onPress: handleGoBack }]
            );
        } catch (error) {
            Alert.alert('Error', error.message);
        }
    };

    // Expose state and actions to the View
    return {
        brands,
        modelsByBrand,
        isLoadingBrands,
        isLoadingModels,
        expandedBrandId,
        selectedVehicle,
        licensePlate,
        isDefault,
        handleBrandPress,
        handleModelSelect,
        handleGoBack,
        handleAddVehicle,
        setLicensePlate,
        setIsDefault,
    };
};