import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    SafeAreaView,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useStripe } from '@stripe/stripe-react-native';
import apiClient from '~/api/client';

const MembershipCheckout = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();

    // 1. Parse Plan Data safely
    const plan = params.plan ? JSON.parse(params.plan) : null;

    // --- STATE ---
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [addingCard, setAddingCard] = useState(false);

    const [wallet, setWallet] = useState(null);
    const [savedCards, setSavedCards] = useState([]);

    const [selectedMethod, setSelectedMethod] = useState('wallet'); // 'wallet' | 'card'
    const [selectedCard, setSelectedCard] = useState(null);

    // --- DATA LOADING ---
    const loadData = async () => {
        try {
            const [walletRes, cardRes] = await Promise.all([
                apiClient.get('/wallet'),
                apiClient.get('/payment/cards')
            ]);

            setWallet(walletRes.data.data);
            const cards = cardRes.data.data;
            setSavedCards(cards);

            // Auto-select default card if exists and none currently selected
            if (cards.length > 0 && !selectedCard) {
                const def = cards.find(c => c.is_default) || cards[0];
                setSelectedCard(def);
            }
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "Failed to load payment details");
        } finally {
            setLoading(false);
        }
    };

    // Refresh data when screen focuses (e.g. returning from Top Up)
    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [])
    );

    // --- ADD CARD LOGIC ---
    const handleAddCard = async () => {
        setAddingCard(true);
        try {
            // 1. Get Intent
            const { data } = await apiClient.get('/payment/setup-intent');

            // 2. Init Sheet
            const { error: initError } = await initPaymentSheet({
                setupIntentClientSecret: data.client_secret,
                merchantDisplayName: 'EV Charge App',
                defaultBillingDetails: { name: 'Valued Member' }
            });
            if (initError) throw initError;

            // 3. Show Sheet
            const { error: sheetError } = await presentPaymentSheet();
            if (sheetError) {
                if (sheetError.code !== 'Canceled') Alert.alert("Error", sheetError.message);
            } else {
                // 4. Save to Backend
                const { setupIntent } = await retrieveSetupIntent(data.client_secret);
                await apiClient.post('/payment/save-card', {
                    payment_method_id: setupIntent.paymentMethodId
                });

                Alert.alert("Success", "Card added successfully");
                loadData(); // Refresh list
            }
        } catch (e) {
            console.error(e);
            Alert.alert("Error", "Failed to add card.");
        } finally {
            setAddingCard(false);
        }
    };

    // --- PAY & SUBSCRIBE LOGIC ---
    const handleSubscribe = async () => {
        // Validation

        console.log("Sending Payload:", {
            membership_plan_id: plan.id,
            payment_method: selectedMethod,
            card_id: selectedMethod === 'card' ? selectedCard.id : null
        });
        if (selectedMethod === 'card' && !selectedCard) {
            return Alert.alert("Selection Required", "Please select a bank card.");
        }
        if (selectedMethod === 'wallet' && (wallet?.balance < parseFloat(plan.price))) {
            return Alert.alert("Insufficient Balance", "Please top up your wallet.");
        }

        setProcessing(true);
        try {
            await apiClient.post('/subscribe', {
                membership_plan_id: plan.id,
                payment_method: selectedMethod,
                card_id: selectedMethod === 'card' ? selectedCard.id : null
            });

            Alert.alert("Success", `Welcome to ${plan.name} Membership!`, [
                { text: "OK", onPress: () => router.replace('/(tabs)') }
            ]);
        } catch (error) {
            const msg = error.response?.data?.message || "Subscription failed";
            console.error("Subscription Error:", error.response.data);
            Alert.alert("Error", msg);
        } finally {
            setProcessing(false);
        }
    };

    if (!plan) return null;

    if (loading) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
            </SafeAreaView>
        );
    }

    const price = parseFloat(plan.price);
    const insufficientBalance = wallet?.balance < price;

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>

                {/* --- SUMMARY CARD --- */}
                <View className="bg-white p-5 rounded-2xl shadow-sm mb-6 border border-gray-100">
                    <Text className="text-gray-500 mb-1 font-medium">Subscription Plan</Text>
                    <Text className="text-xl font-bold text-gray-800 mb-4">{plan.name}</Text>

                    <View className="flex-row justify-between pt-4 border-t border-gray-100 items-center">
                        <Text className="text-lg font-bold text-gray-800">Total to Pay</Text>
                        <Text className="text-3xl font-extrabold text-[#4CAF50]">MYR {price.toFixed(2)}</Text>
                    </View>
                </View>

                <Text className="text-lg font-bold text-gray-800 mb-3">Select Payment Method</Text>

                {/* --- METHOD 1: WALLET --- */}
                <TouchableOpacity
                    onPress={() => setSelectedMethod('wallet')}
                    activeOpacity={0.9}
                >
                    <View className={`bg-white rounded-xl shadow-sm overflow-hidden border-2 mb-4
                        ${selectedMethod === 'wallet' ? 'border-[#4CAF50]' : 'border-transparent'}`}
                    >
                        <View className="p-4 flex-row justify-between items-center">
                            <View className="flex-row items-center">
                                <MaterialIcons
                                    name="account-balance-wallet"
                                    size={24}
                                    color={selectedMethod === 'wallet' ? '#4CAF50' : 'gray'}
                                />
                                <View className="ml-3">
                                    <Text className="text-base font-bold text-gray-900">Wallet</Text>
                                    <Text className="text-gray-500 text-xs">Balance: MYR {wallet?.balance || '0.00'}</Text>
                                </View>
                            </View>
                            {selectedMethod === 'wallet' && (
                                <MaterialIcons name="check-circle" size={24} color="#4CAF50" />
                            )}
                        </View>

                        {/* Insufficient Warning */}
                        {selectedMethod === 'wallet' && insufficientBalance && (
                            <View className="px-4 pb-4">
                                <Text className="text-[#F44236] text-xs mb-3">
                                    Insufficient balance. Please top up.
                                </Text>
                                <TouchableOpacity
                                    onPress={() => router.push('/wallet/topup')}
                                    className="bg-green-50 border border-green-200 p-3 rounded-lg items-center"
                                >
                                    <Text className="text-green-700 font-bold text-sm">Top Up Now</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </TouchableOpacity>

                {/* --- METHOD 2: CARD --- */}
                <TouchableOpacity
                    onPress={() => setSelectedMethod('card')}
                    activeOpacity={0.9}
                >
                    <View className={`bg-white rounded-xl shadow-sm border-2 overflow-hidden
                        ${selectedMethod === 'card' ? 'border-[#4CAF50]' : 'border-transparent'}`}
                    >
                        <View className="p-4 flex-row justify-between items-center border-b border-gray-100">
                            <View className="flex-row items-center">
                                <MaterialIcons
                                    name="credit-card"
                                    size={24}
                                    color={selectedMethod === 'card' ? '#1565C0' : 'gray'}
                                />
                                <Text className="text-base font-bold text-gray-900 ml-3">Bank Card</Text>
                            </View>
                        </View>

                        {/* Expandable Card List */}
                        <View className="bg-white">
                            {savedCards.length > 0 ? (
                                savedCards.map((card) => {
                                    const isSelected = selectedCard?.id === card.id && selectedMethod === 'card';
                                    return (
                                        <TouchableOpacity
                                            key={card.id}
                                            onPress={() => {
                                                setSelectedCard(card);
                                                setSelectedMethod('card');
                                            }}
                                            className={`p-4 pl-6 flex-row justify-between items-center border-b border-gray-100 active:bg-gray-50
                                                ${isSelected ? 'bg-green-50' : 'bg-white'}`}
                                        >
                                            <View className="flex-row items-center">
                                                <MaterialIcons
                                                    name="payment"
                                                    size={24}
                                                    color={isSelected ? "#4CAF50" : "gray"}
                                                />
                                                <View className="ml-3">
                                                    <Text className={`capitalize ${isSelected ? 'font-bold text-gray-800' : 'font-medium text-gray-600'}`}>
                                                        {card.card_type}
                                                    </Text>
                                                    <Text className="text-xs text-gray-400">
                                                        Expires {card.exp_month}/{card.exp_year}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View className="flex-row items-center">
                                                <Text className={`mr-3 ${isSelected ? 'font-bold text-gray-800' : 'text-gray-500'}`}>
                                                    •••• {card.card_no}
                                                </Text>
                                                {isSelected ? (
                                                    <MaterialIcons name="check-circle" size={24} color="#4CAF50" />
                                                ) : (
                                                    <MaterialIcons name="radio-button-unchecked" size={24} color="#BDBDBD" />
                                                )}
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })
                            ) : (
                                <View className="p-6 items-center">
                                    <Text className="text-gray-400 italic text-sm">No cards saved.</Text>
                                </View>
                            )}

                            {/* Add Card Button */}
                            <TouchableOpacity
                                onPress={handleAddCard}
                                disabled={addingCard}
                                className="p-4 pl-6 flex-row items-center active:bg-gray-50"
                            >
                                {addingCard ? (
                                    <ActivityIndicator size="small" color="#1565C0" />
                                ) : (
                                    <>
                                        <View className="w-8 h-8 rounded-full border border-gray-300 mr-3 items-center justify-center bg-white">
                                            <MaterialIcons name="add" size={18} color="#1565C0" />
                                        </View>
                                        <Text className="text-[#1565C0] font-bold">Add New Card</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </TouchableOpacity>

            </ScrollView>

            {/* --- BOTTOM BUTTON --- */}
            <View className="p-4 bg-white border-t border-gray-100 shadow-lg">
                <TouchableOpacity
                    onPress={handleSubscribe}
                    disabled={processing}
                    className={`w-full py-4 rounded-xl items-center shadow-md
                        ${processing ? 'bg-green-300' : 'bg-[#4CAF50]'}`}
                >
                    {processing ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-bold text-lg">Pay & Subscribe</Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

export default MembershipCheckout;