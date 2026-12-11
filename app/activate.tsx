import React, { useState, useEffect, useCallback } from 'react';
import { Text, Alert, Pressable, SafeAreaView, ActivityIndicator, TouchableOpacity, View, Modal, ScrollView } from 'react-native';
import ChargingBatteryFields from '~/components/ChargingBatteryFields';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useFocusEffect, usePathname } from 'expo-router';
import apiClient from '~/api/client';
import { useStripe } from '@stripe/stripe-react-native';
import { useChargingProximity } from '~/viewModels/useChargingProximity';
import { chargingPoint } from '~/models/ChargingProximity';
import { batteryPercent, chargingRangeError } from '~/models/ChargingStart';


const DEPOSIT_AMOUNT = 50.00; // Minimum deposit 

const DetailRow = ({ label, value, classname }) => (
    <View className="flex-row justify-between items-center mb-2">
        <Text className="text-gray-500 text-base">{label}</Text>
        <Text className={`text-gray-800 font-bold text-base ${classname}`}>{value}</Text>
    </View>
);

const ActivationSuccessModal = ({ visible, onClose }) => (
    <Modal
        animationType="fade"
        transparent={true}
        visible={visible}
        onRequestClose={onClose}
    >
        <Pressable onPress={onClose} className="flex-1 justify-center items-center bg-black/50">
            <Pressable className="w-11/12 bg-white rounded-2xl p-6 items-center shadow-xl">
                <TouchableOpacity onPress={onClose} className="absolute top-4 right-4">
                    <MaterialIcons name="close" size={28} />
                </TouchableOpacity>
                <View className='m-4 mt-8 p-8 rounded-full bg-[#87C784]'>
                    <MaterialIcons name="check" size={80} color='#FFFFFF' />
                </View>
                <Text className="text-2xl font-bold text-[#81C784] mt-5">Charger Activated!</Text>
                <Text className="text-base text-gray-600 text-center mt-2 px-2">
                    Final amount will be charged after the session completes.
                </Text>
                <Text className="text-sm text-gray-500 text-center mt-6">
                    Please disconnect within 15 minutes of completion to avoid <Text className="text-red-500 font-bold">penalty fees</Text>.
                </Text>
            </Pressable>
        </Pressable>
    </Modal>
);

const Activate = () => {
    const params = useLocalSearchParams();
    const { chargerId, selectedVehicle } = params;

    const pathname = usePathname();
    const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();

    const [isLoading, setIsLoading] = useState(true);
    const [isActivating, setIsActivating] = useState(false);
    const [isModalVisible, setModalVisible] = useState(false);
    const [addingCard, setAddingCard] = useState(false);


    const [charger, setCharger] = useState(null);
    const proximity = useChargingProximity(chargingPoint(charger?.station));
    const [vehicle, setVehicle] = useState(null);
    const [wallet, setWallet] = useState(null);
    const [savedCards, setSavedCards] = useState([]);

    const [currentText, setCurrentText] = useState(() => String(batteryPercent(params.initialSoc) ?? ''));
    const [targetText, setTargetText] = useState(() => String(batteryPercent(params.targetSoc) ?? ''));
    const initialSoc = batteryPercent(currentText);
    const targetSoc = batteryPercent(targetText);
    const batteryError = chargingRangeError(initialSoc, targetSoc);
    const planned = batteryPercent(params.initialSoc) != null && !!params.vehicleId && batteryPercent(params.targetSoc) != null;
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('wallet');
    const [selectedCard, setSelectedCard] = useState(null);
    useEffect(() => {
        if (selectedVehicle) {
            try {
                const parsed = JSON.parse(selectedVehicle);
                setVehicle(parsed);
                console.log("Vehicle updated from selection:", parsed);
            } catch (e) {
                console.error("Error parsing selected vehicle:", e);
            }
        }
    }, [selectedVehicle]);

    useEffect(() => {
        const loadInitialData = async () => {
            if (selectedVehicle) {
                setIsLoading(false);
                return;
            }
            if (!chargerId) {
                Alert.alert("Error", "Invalid Charger ID. Please scan again.");
                router.back();
                return;
            }

            try {
                const [chargerRes, vehicleRes, walletRes, savedCardsRes] = await Promise.all([
                    apiClient.get(`/chargers/${chargerId}`),
                    apiClient.get('/vehicles'),
                    apiClient.get('/wallet'),
                    apiClient.get('/payment/cards'),
                ]);

                console.log("Charger Data:", chargerRes.data);
                if (!chargerRes.data) {
                    Alert.alert("Error", "Charger not found. Please scan again.");
                    router.back();
                    return;
                }
                const allowedStatuses = ['available', 'reserved'];
                const currentStatus = chargerRes.data.status ? chargerRes.data.status.toLowerCase() : null;

                if (!currentStatus || !allowedStatuses.includes(currentStatus)) {
                    Alert.alert("Charger Unavailable", "This charger is currently not available. Please choose another charger.");
                    router.back();
                    return;
                }
                setCharger(chargerRes.data);

                const allVehicles = vehicleRes.data.data || [];
                if (planned && !allVehicles.some(v => String(v.id) === params.vehicleId)) {
                    Alert.alert('Vehicle unavailable', 'Return to Trip Planner and select your vehicle again.');
                    router.back(); return;
                }
                const defaultVehicle = allVehicles.find(v => String(v.id) === params.vehicleId) || allVehicles.find(v => v.is_default) || allVehicles[0];
                if (defaultVehicle) {
                    setVehicle(defaultVehicle);
                    console.log("Default Vehicle Loaded:", defaultVehicle);
                }

                //Wallet & Card Setup
                setWallet(walletRes.data.data);
                setSavedCards(savedCardsRes.data.data);

                const cards = savedCardsRes.data.data;
                setSavedCards(cards);
                if (cards.length > 0 && !selectedCard) {
                    const defaultCard = cards.find(c => c.is_default) || cards[0];
                    setSelectedCard(defaultCard);
                }
            } catch (error) {
                console.error(error);
                Alert.alert("Error", "Failed to load charger details.");
                router.back();
            } finally {
                setIsLoading(false);
            }
        };
        loadInitialData();
    }, []);

    useFocusEffect(
        useCallback(() => {
            const refreshFinancials = async () => {
                if (isLoading) return;
                try {
                    const [walletRes, savedCardsRes] = await Promise.all([
                        apiClient.get('/wallet'),
                        apiClient.get('/payment/cards'),
                    ]);
                    setWallet(walletRes.data.data);
                    setSavedCards(savedCardsRes.data.data);
                } catch (e) { console.log("Silent refresh failed", e); }
            };
            refreshFinancials();
        }, [isLoading])
    );

    const handleChangeVehicle = () => {
        console.log(pathname);
        router.push({
            pathname: '/myvehicles',
            params: {
                selectionMode: 'true',
                returnPath: pathname,
                chargerId: chargerId,
                currentVehicleId: vehicle?.id
            }
        });
    };

    const handleStripeDeposit = async () => {
        console.log("Initiating Stripe Deposit with card:", selectedCard);
        if (!selectedCard) {
            Alert.alert("Selection Required", "Please select a bank card to proceed.");
            return null;
        }

        try {
            const response = await apiClient.post('/payment/create-hold-intent', {
                amount: DEPOSIT_AMOUNT,
                payment_method_id: selectedCard.payment_method_id
            });

            const { paymentIntentId, status } = response.data;
            if (status === 'requires_action') {
                Alert.alert("Authentication Required", "Please check your banking app to authorize this deposit.");
                return null;
            }
            return paymentIntentId;
        } catch (error) {
            console.error("Deposit Error:", error);
            const msg = error.response?.data?.message || "Card authorization failed.";
            Alert.alert("Payment Failed", msg);
            return null;
        }
    };

    const handleAddCard = async () => {
        setAddingCard(true);
        try {
            // Get Setup Intent
            const response = await apiClient.get('/payment/setup-intent');
            const clientSecret = response.data.client_secret;

            // Initialize Sheet
            const { error: initError } = await initPaymentSheet({
                setupIntentClientSecret: clientSecret,
                merchantDisplayName: 'EV Charger App',
                defaultBillingDetails: { name: 'Member' }
            });

            if (initError) throw new Error(initError.message);

            // Present Sheet
            const { error: sheetError } = await presentPaymentSheet();

            if (sheetError) {
                if (sheetError.code !== 'Canceled') {
                    Alert.alert("Error", sheetError.message);
                }
            } else {
                //Success - Retrieve Details
                const { setupIntent, error: retrieveError } = await retrieveSetupIntent(clientSecret);

                if (retrieveError) {
                    Alert.alert("Error", "Card verified but details retrieval failed.");
                    return;
                }

                //Save to Backend
                await apiClient.post('/payment/save-card', {
                    payment_method_id: setupIntent.paymentMethodId
                });

                Alert.alert("Success", "Card added successfully!");
                loadData(); // Refresh card list 
            }
        } catch (error) {
            console.error("Add Card Error:", error);
            if (error.response?.status === 409) {
                Alert.alert("Duplicate", "This card is already in your wallet.");
            } else {
                Alert.alert("Error", error.response?.data?.message || "Failed to add card.");
            }
        } finally {
            setAddingCard(false);
        }
    };

    const handleActivation = async () => {
        if (isActivating || proximity.blockReason) return;
        if (!vehicle) {
            Alert.alert("No Vehicle", "Please add a vehicle first.");
            return;
        }

        if (batteryError || initialSoc == null || targetSoc == null) {
            Alert.alert("Battery levels", batteryError || 'Enter valid current and target battery levels.');
            return;
        }

        setIsActivating(true);
        let paymentReferenceId = null;

        try { await proximity.checkNow(); }
        catch (error) { Alert.alert('Check your location', error instanceof Error ? error.message : 'Check your current location and try again.'); setIsActivating(false); return; }

        if (selectedPaymentMethod === 'wallet') {
            if ((wallet?.balance || 0) < DEPOSIT_AMOUNT) {
                Alert.alert("Insufficient Wallet Balance", `Please top up at least RM ${DEPOSIT_AMOUNT.toFixed(2)}.`);
                setIsActivating(false);
                return;
            }
        }
        else if (selectedPaymentMethod === 'card') {
            // Run Stripe Flow
            paymentReferenceId = await handleStripeDeposit();
            if (!paymentReferenceId) {
                setIsActivating(false);
                return; // Stop if stripe failed/cancelled
            }
        }

        try {
            const driverLocation = await proximity.checkNow();
            const startRes = await apiClient.post('/charging-sessions/start', {
                charger_id: chargerId,
                vehicle_id: vehicle.id,
                initial_soc: initialSoc,
                target_soc: targetSoc,
                payment_method: selectedPaymentMethod,
                payment_intent_id: paymentReferenceId,
                driver_location: driverLocation,
            });

            setModalVisible(true);
            setTimeout(() => {
                setModalVisible(false);
                router.replace('/(tabs)');
            }, 2000);

        } catch (error) {
            console.error("Activation Error:", JSON.stringify(error.response));
            const msg = error.response?.data?.message || error.message || "Failed to communicate with charger.";
            Alert.alert("Activation Failed", msg);
        } finally {
            setIsActivating(false);
        }
    };
    if (isLoading) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-[#F5F5F5]">
                <ActivityIndicator size="large" color="#4CAF50" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className='flex-1 bg-[#F5F5F5]'>

            <ActivationSuccessModal
                visible={isModalVisible}
                onClose={() => setModalVisible(false)}
            />
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
                <View className="bg-white rounded-xl shadow-sm p-5 my-4">
                    <Text className="text-lg font-semibold mb-4 text-gray-800">Charger Detail</Text>


                    <DetailRow classname="" label="Location" value={charger?.station?.name || "Unknown Location"} />
                    <DetailRow classname="" label="Connector" value={charger?.connector_type || "Unknown"} />
                    <DetailRow classname="" label="Power Output" value={`${charger?.power_output || 0} kW`} />
                    <DetailRow classname="" label="Rate" value={`MYR ${charger?.fee || '1.00'} / kWh`} />
                    <DetailRow classname="capitalize" label="Status" value={charger?.status || "Unknown"} />
                </View>


                <View className="flex-row justify-between items-center mt-4 mb-2">
                    <Text className="text-lg font-semibold text-gray-800">{planned ? 'Selected vehicle' : 'Select Vehicle'}</Text>
                    {!planned && <TouchableOpacity onPress={handleChangeVehicle}>
                        <Text className="text-[#81C784] font-semibold">Change</Text>
                    </TouchableOpacity>}
                </View>

                <View className="bg-white rounded-xl shadow-sm p-5">
                    {vehicle ? (
                        <>
                            <View className="flex-row justify-between">
                                <View>
                                    <Text className="text-xl font-bold text-gray-900">
                                        {vehicle.model?.brand.name} {vehicle.model?.name || "Unknown Model"}
                                    </Text>

                                    <Text className="text-gray-500 mt-1">{vehicle.license_plate}</Text>

                                    <Text className="text-gray-400 text-xs mt-1">
                                        {vehicle.model?.battery_capacity} kWh • {vehicle.model?.connector_type}
                                    </Text>
                                </View>

                                <View className="items-end justify-center">
                                    <Text className="text-xs text-gray-400 mb-1">Battery State</Text>
                                    <Text className="text-4xl font-bold text-[#81C784]">{initialSoc == null ? '—' : `${initialSoc}%`}</Text>
                                </View>
                            </View>

                            {!planned && <ChargingBatteryFields current={currentText} target={targetText}
                                onCurrentChange={setCurrentText} onTargetChange={setTargetText} disabled={isActivating} />}
                            {planned && <Text className="text-center text-[#25632B] font-semibold mt-2">Battery: {initialSoc}% → {targetSoc}% · Stops automatically</Text>}
                            {!!batteryError && <Text className="text-amber-800 mt-2">{batteryError}</Text>}
                        </>
                    ) : (
                        <TouchableOpacity onPress={() => router.push('/addvehicle')} className="py-4 items-center">
                            <Text className="text-gray-500">No vehicle found.</Text>
                            <Text className="text-[#4CAF50] font-bold mt-2">+ Add Vehicle</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Payment Methods */}
                <Text className="text-lg font-semibold text-gray-800 mt-6 mb-2">Payment Methods</Text>

                {/* Wallet */}
                <TouchableOpacity onPress={() => setSelectedPaymentMethod('wallet')} activeOpacity={0.9}>
                    <View className={`bg-white rounded-xl shadow-sm overflow-hidden border-2 mb-4
                        ${selectedPaymentMethod === 'wallet' ? 'border-[#81C784]' : 'border-transparent'}`}
                    >
                        <View className="p-4 flex-row justify-between items-start">
                            <View className="flex-row items-center">
                                <MaterialIcons name="account-balance-wallet" size={24} color={selectedPaymentMethod === 'wallet' ? '#4CAF50' : 'gray'} />
                                <Text className="text-xl font-bold text-gray-900 ml-3">Wallet</Text>
                            </View>
                            <View className="items-end">
                                <Text className="text-[#81C784] font-bold text-3xl">{wallet?.balance || '0.00'}</Text>
                                <Text className="text-gray-500">MYR</Text>
                            </View>
                        </View>

                        {/* Insufficient vs Sufficient */}
                        {selectedPaymentMethod === 'wallet' && (
                            <>
                                {wallet?.balance < DEPOSIT_AMOUNT ? (
                                    <>
                                        <Text className="text-[#F44236] text-xs px-4 -mt-2 mb-3">
                                            Insufficient balance. You need at least <Text className="font-bold">RM {DEPOSIT_AMOUNT.toFixed(2)}</Text> to start a session.
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => router.push('/topup')}
                                            className="bg-[#81C784] p-3"
                                        >
                                            <Text className="text-white text-center font-bold text-base">Top Up </Text>
                                        </TouchableOpacity>
                                    </>
                                ) : (
                                    <Text className="text-xs text-[#F44236]  px-4 -mt-2 mb-3">
                                        A holding deposit of <Text className="font-bold">RM {DEPOSIT_AMOUNT.toFixed(2)}</Text> will be reserved.
                                    </Text>
                                )}
                            </>
                        )}
                    </View>
                </TouchableOpacity>

                {/* Card */}
                <TouchableOpacity onPress={() => setSelectedPaymentMethod('card')} activeOpacity={0.9}>
                    <View className={`bg-white rounded-xl shadow-sm border-2 overflow-hidden
                        ${selectedPaymentMethod === 'card' ? 'border-[#81C784]' : 'border-transparent'}`}
                    >
                        <View className='p-4 flex-row justify-between items-center border-b border-gray-100'>
                            <View className="flex-row items-center">
                                <MaterialIcons name="credit-card" size={24} color={selectedPaymentMethod === 'card' ? '#1565C0' : 'gray'} />
                                <Text className="text-xl font-bold text-gray-900 ml-3">Linked Bank Card</Text>
                            </View>
                        </View>

                        {/* Card List Area */}
                        <View className="bg-white">
                            {savedCards.length > 0 ? (
                                savedCards.map((card) => {
                                    const isSelected = selectedCard?.id === card.id && selectedPaymentMethod === 'card';
                                    return (
                                        <TouchableOpacity
                                            key={card.id}
                                            onPress={() => {
                                                setSelectedCard(card);
                                                setSelectedPaymentMethod('card');
                                            }}
                                            className={`p-4 pl-6 flex-row justify-between items-center border-b border-gray-100 active:bg-gray-50 
                                                ${isSelected ? 'bg-green-50' : 'bg-white'}`}
                                        >
                                            <View className="flex-row items-center">
                                                <MaterialIcons
                                                    name="payment"
                                                    size={24}
                                                    color={isSelected ? "#81C784" : "gray"}
                                                />
                                                <View className=''>
                                                    <Text className={`ml-3 text-base capitalize ${isSelected ? 'font-bold text-gray-800' : 'font-medium text-gray-600'}`}>
                                                        {card.card_type}
                                                    </Text>
                                                    <Text className="ml-3 text-gray-400 text-xs">
                                                        Expires {card.exp_month}/{card.exp_year}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View className="flex-row items-center">
                                                <Text className={`mr-3 text-base ${isSelected ? 'text-gray-800 font-bold' : 'text-gray-500 '}`}>
                                                    •••• {card.card_no}
                                                </Text>

                                                <View className={`w-6 h-6 rounded-full border items-center justify-center
                                                ${isSelected ? 'border-[#81C784] bg-[#81C784]' : 'border-gray-300'}`}>
                                                    {isSelected && <MaterialIcons name="check" size={16} color="white" />}
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })
                            ) : (
                                <View className="p-6 items-center">
                                    <Text className="text-gray-400 italic">No cards saved yet.</Text>
                                </View>
                            )}

                            {/* Add New Card Button */}
                            <TouchableOpacity
                                onPress={handleAddCard}
                                className="p-4 pl-6 flex-row items-center active:bg-gray-50"
                            >
                                <View className="w-6 h-6 border rounded-sm border-gray-300 mr-4 items-center justify-center bg-white ">
                                    <MaterialIcons name="add" size={18} color="#4b5563" />
                                </View>
                                <Text className="font-medium text-gray-600">Add New Card</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Deposit Warning for Card */}
                        {selectedPaymentMethod === 'card' && (
                            <View className="p-4 pt-2">
                                <Text className="text-xs text-[#F44236]">
                                    A holding deposit of <Text className="font-bold">RM {DEPOSIT_AMOUNT.toFixed(2)}</Text> will be reserved.
                                </Text>
                            </View>
                        )}
                    </View>
                </TouchableOpacity>
            </ScrollView>

            <View className="w-full bg-[#F5F5F5] p-4 pt-2">
                <Text accessibilityLiveRegion="polite" className={proximity.blockReason ? 'text-amber-800 mb-2' : 'text-green-800 mb-2'}>
                    {proximity.blockReason || `You are ${Math.round(proximity.distance ?? 0)} m from this charger. Start is available within 100 m.`}
                </Text>
                <TouchableOpacity
                    onPress={handleActivation}
                    disabled={isLoading || isActivating || !!proximity.blockReason || !!batteryError || !vehicle}
                    activeOpacity={0.8}
                    className={`rounded-xl p-4 shadow-lg flex-row justify-center items-center 
                        ${isLoading || isActivating || proximity.blockReason || batteryError || !vehicle ? 'bg-[#81C784]' : 'bg-[#4CAF50]'}`}
                >
                    {isLoading || isActivating ? (
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        //TODO use swipe button is better
                        <Text className="text-white text-center font-bold text-lg">Start Charger</Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

export default Activate;
