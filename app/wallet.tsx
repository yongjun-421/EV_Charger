import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    SafeAreaView,
    ScrollView,
    RefreshControl,
    Image
} from 'react-native';
import { useStripe } from '@stripe/stripe-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
// import CardIcon, { getCardLogo } from '~/components/CardIcon'; // Ensure you have this component from previous steps

const Wallet = () => {
    const router = useRouter();
    const { initPaymentSheet, presentPaymentSheet, retrieveSetupIntent } = useStripe();

    // Data State
    const [balance, setBalance] = useState('0.00');
    const [cards, setCards] = useState([]);

    // UI State
    const [loadingData, setLoadingData] = useState(true);
    const [addingCard, setAddingCard] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    // 1. Fetch Data (Balance & Cards)
    const fetchData = async () => {
        try {
            const [walletRes, cardsRes] = await Promise.all([
                apiClient.get('/wallet'),
                apiClient.get('/payment/cards')
            ]);

            setBalance(walletRes.data.data.balance);
            setCards(cardsRes.data.data);
        } catch (error) {
            console.error("Wallet Load Error", error);
        } finally {
            setLoadingData(false);
            setRefreshing(false);
        }
    };

    // Load on mount and when screen focuses
    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    // 2. Logic to Add New Card (Stripe Sheet)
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
                await apiClient.post('/save-card', {
                    payment_method_id: setupIntent.paymentMethodId
                });

                Alert.alert("Success", "Card added successfully!");
                fetchData(); // Refresh the list immediately
            }
        } catch (error) {
            console.error("Add Card Error:", error);
            if (error.response?.status === 409) {
                Alert.alert("Duplicate", "This card is already in your wallet.");
            } else {
                Alert.alert("Error", error.response?.data?.message || "Failed to add card. Please try again.");
            }
        } finally {
            setAddingCard(false);
        }
    };

    // 3. Logic to Top Up (Placeholder navigation)
    const handleTopUp = () => {
        router.push('/topup');
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <ScrollView
                contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >

                {/* --- HEADER --- */}
                <Text className="text-3xl font-bold text-gray-800 mb-6">My Wallet</Text>

                {/* --- BALANCE CARD --- */}
                <View className="bg-[#4CAF50] rounded-2xl p-6 shadow-lg mb-8 relative overflow-hidden">
                    {/* Background decoration */}
                    <MaterialCommunityIcons name="wallet-outline" size={120} color="white" style={{ position: 'absolute', right: -30, bottom: -30, opacity: 0.2 }} />

                    <Text className="text-green-100 font-medium text-sm uppercase tracking-wider">Current Balance</Text>
                    <Text className="text-white text-4xl font-bold mt-1 mb-6">MYR {balance}</Text>

                    <View className="flex-row">
                        <TouchableOpacity
                            onPress={handleTopUp}
                            className="bg-white px-5 py-2.5 rounded-lg flex-row items-center shadow-sm"
                        >
                            <MaterialIcons name="add" size={20} color="#4CAF50" />
                            <Text className="text-[#4CAF50] font-bold ml-1">Top Up</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* --- SAVED CARDS SECTION --- */}
                <View>
                    <Text className="text-lg font-bold text-gray-800 mb-4">Saved Cards</Text>

                    {loadingData ? (
                        <ActivityIndicator color="#4CAF50" />
                    ) : (
                        <>
                            {/* List of Cards */}
                            {cards.map((card) => {
                                // const logo = getCardLogo(card.card_type);
                                let logo = null;
                                return (
                                    <TouchableOpacity key={card.id}
                                        onPress={() => router.push({
                                            pathname: '/card',
                                            params: { card: JSON.stringify(card) }
                                        })} className="bg-white p-4 rounded-xl mb-3 shadow-sm border border-gray-100 flex-row items-center justify-between">
                                        <View className="flex-row items-center">
                                            {/* Card Icon */}
                                            <View className="w-12 h-8 bg-gray-50 rounded items-center justify-center mr-4 border border-gray-200">
                                                {logo ? (
                                                    <Image source={{ uri: logo.uri }} style={{ width: 30, height: 20 }} resizeMode="contain" />
                                                ) : (
                                                    <MaterialIcons name="credit-card" size={24} color="#9CA3AF" />
                                                )}
                                            </View>

                                            {/* Details */}
                                            <View>
                                                <Text className="text-gray-800 font-bold text-base capitalize">
                                                    {card.card_type} <Text className="text-gray-400 font-normal">•••• {card.card_no}</Text>
                                                </Text>
                                                <Text className="text-gray-400 text-xs mt-0.5">
                                                    Expires {card.exp_month}/{card.exp_year}
                                                </Text>
                                            </View>
                                        </View>

                                        {card.is_default && (
                                            <View className="bg-green-100 px-2 py-1 rounded">
                                                <Text className="text-green-700 text-[10px] font-bold">DEFAULT</Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                );
                            })}

                            {/* Empty State */}
                            {cards.length === 0 && (
                                <Text className="text-gray-400 text-center mb-4 italic">No cards saved yet.</Text>
                            )}

                            {/* --- ADD CARD BUTTON --- */}
                            <TouchableOpacity
                                onPress={handleAddCard}
                                disabled={addingCard}
                                className="bg-white border-2 border-dashed border-gray-300 p-4 rounded-xl flex-row items-center justify-center mt-2 active:bg-gray-50"
                            >
                                {addingCard ? (
                                    <ActivityIndicator size="small" color="#4CAF50" />
                                ) : (
                                    <>
                                        <MaterialIcons name="add-circle-outline" size={24} color="#666" />
                                        <Text className="text-gray-600 font-bold ml-2">Add New Card</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </>
                    )}
                </View>

                {/* Footer Info */}
                <View className="mt-8 flex-row justify-center items-center">
                    <MaterialIcons name="lock" size={14} color="#9CA3AF" />
                    <Text className="text-gray-400 text-xs ml-1">Payments secured by Stripe</Text>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
};

export default Wallet;