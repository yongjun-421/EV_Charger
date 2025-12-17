import React, { useState, useCallback } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
    ScrollView,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStripe } from '@stripe/stripe-react-native';
import apiClient from '~/api/client';

const PRESET_AMOUNTS = [20, 50, 100, 200];

const TopUp = () => {
    const router = useRouter();

    const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();

    const [amount, setAmount] = useState('');
    const [savedCards, setSavedCards] = useState([]);
    const [selectedCardId, setSelectedCardId] = useState(null);
    const [addingCard, setAddingCard] = useState(false);


    const [loadingCards, setLoadingCards] = useState(true);
    const [processing, setProcessing] = useState(false);

    useFocusEffect(
        useCallback(() => {
            fetchCards();
        }, [])
    );

    const fetchCards = async () => {
        setLoadingCards(true);
        try {
            const response = await apiClient.get('/payment/cards');
            const cards = response.data.data;
            setSavedCards(cards);
            if (cards.length > 0 && !selectedCardId) {
                const defaultCard = cards.find(c => c.is_default) || cards[0];
                setSelectedCardId(defaultCard.id);
            }
        } catch (error) {
            console.error("Fetch cards error", error);
        } finally {
            setLoadingCards(false);
        }
    };

    const handlePresetPress = (val) => {
        setAmount(val.toString());
    };

    const handleAddCard = async () => {
        setAddingCard(true);
        try {
            // A. Get Setup Intent
            const response = await apiClient.get('/payment/setup-intent');
            const clientSecret = response.data.client_secret;

            // B. Initialize Sheet
            const { error: initError } = await initPaymentSheet({
                setupIntentClientSecret: clientSecret,
                merchantDisplayName: 'EV Charger App',
                defaultBillingDetails: { name: 'Member' } // Can preload user name here
            });

            if (initError) throw new Error(initError.message);

            // C. Present Sheet
            const { error: sheetError } = await presentPaymentSheet();

            if (sheetError) {
                if (sheetError.code !== 'Canceled') {
                    Alert.alert("Error", sheetError.message);
                }
            } else {
                // D. Success - Retrieve Details
                const { setupIntent, error: retrieveError } = await retrieveSetupIntent(clientSecret);

                if (retrieveError) {
                    Alert.alert("Error", "Card verified but details retrieval failed.");
                    return;
                }

                // E. Save to Backend
                await apiClient.post('/payment/save-card', {
                    payment_method_id: setupIntent.paymentMethodId
                });

                Alert.alert("Success", "Card added successfully!");
                await fetchCards(); // Refresh the list immediately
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

    const handleTopUp = async () => {
        const val = parseFloat(amount);
        if (isNaN(val) || val < 10) {
            Alert.alert("Invalid Amount", "Minimum top up amount is RM 10.00");
            return;
        }
        if (!selectedCardId) {
            Alert.alert("Select Card", "Please select or add a bank card to proceed.");
            return;
        }

        setProcessing(true);
        try {
            await apiClient.post('/wallet/top-up', {
                amount: val,
                card_id: selectedCardId
            });

            Alert.alert(
                "Top Up Successful",
                `Your wallet has been credited with RM ${val.toFixed(2)}.`,
                [{ text: "OK", onPress: () => router.back() }]
            );

        } catch (error) {
            console.error("Top Up Error", error);
            const msg = error.response?.data?.message || "Transaction failed.";
            Alert.alert("Error", msg);
        } finally {
            setProcessing(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={{ flex: 1 }}
            >


                <ScrollView contentContainerStyle={{ padding: 20 }}>

                    {/* Amount Input */}
                    <View className="bg-white rounded-xl p-6 mb-4 shadow-sm border border-gray-200">
                        <Text className="text-xl text-gray-400 font-bold">Enter Amount</Text>
                        <View className="flex-row items-center border-b border-gray-200 mt-2 pb-2">
                            <Text className="text-3xl font-bold text-gray-800 mr-2">RM</Text>
                            <TextInput
                                value={amount}
                                onChangeText={setAmount}
                                keyboardType="decimal-pad"
                                placeholder="0.00"
                                className="flex-1 text-4xl font-bold text-[#4CAF50]"
                                autoFocus={false}
                            />
                        </View>
                        <Text className="text-xs text-gray-400 mt-2">Minimum Top Up RM 10.00</Text>
                    </View>

                    {/* Presets */}
                    <View className="flex-row justify-between mb-8">
                        {PRESET_AMOUNTS.map((val) => (
                            <TouchableOpacity
                                key={val}
                                onPress={() => handlePresetPress(val)}
                                className="bg-white border border-green-100 rounded-lg px-4 py-2 shadow-sm active:bg-green-50"
                            >
                                <Text className="text-green-700 font-bold text-base">RM {val}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Card Selection Header */}
                    <View className="flex-row justify-between items-center mb-3">
                        <Text className="text-gray-600 font-bold">Pay With</Text>
                    </View>

                    {loadingCards ? (
                        <ActivityIndicator color="#4CAF50" />
                    ) : (
                        <View className="bg-white rounded-xl overflow-hidden border border-gray-100 shadow-sm">
                            {savedCards.length > 0 ? (
                                savedCards.map((card) => {
                                    const isSelected = selectedCardId === card.id;

                                    return (
                                        <TouchableOpacity
                                            key={card.id}
                                            onPress={() => setSelectedCardId(card.id)}
                                            className={`p-4 pl-6 flex-row justify-between items-center border-b border-gray-100 active:bg-gray-50 
                                                ${isSelected ? 'bg-green-50' : 'bg-white'}`}
                                        >
                                            {/* LEFT: Icon + Brand */}
                                            <View className="flex-row items-center">
                                                <MaterialIcons
                                                    name="payment"
                                                    size={24}
                                                    color={isSelected ? "#4CAF50" : "gray"}
                                                />
                                                <View>
                                                    <Text className={`ml-3 text-base capitalize ${isSelected ? 'font-bold text-gray-800' : 'font-medium text-gray-600'}`}>
                                                        {card.card_type}
                                                    </Text>
                                                    <Text className="ml-3 text-gray-400 text-xs">
                                                        Expires {card.exp_month}/{card.exp_year}
                                                    </Text>
                                                </View>
                                            </View>

                                            {/* RIGHT: Number + Checkmark */}
                                            <View className="flex-row items-center">
                                                <Text className={`mr-3 text-base ${isSelected ? 'text-gray-800 font-bold' : 'text-gray-500 '}`}>
                                                    •••• {card.card_no}
                                                </Text>

                                                <View className={`w-6 h-6 rounded-full border items-center justify-center
                                                    ${isSelected ? 'border-[#4CAF50] bg-[#4CAF50]' : 'border-gray-300'}`}>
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
                    )}

                </ScrollView>

                {/* Bottom Button */}
                <View className="p-4 bg-white border-t border-gray-100 shadow-lg">
                    <TouchableOpacity
                        onPress={handleTopUp}
                        disabled={processing}
                        className={`w-full py-4 rounded-xl items-center shadow-md
                            ${processing ? 'bg-green-300' : 'bg-[#4CAF50]'}`}
                    >
                        {processing ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text className="text-white font-bold text-lg">
                                Confirm Top Up
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>

            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default TopUp;