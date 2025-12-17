import React, { useState } from 'react';
import { 
    View, 
    Text, 
    SafeAreaView, 
    TouchableOpacity, 
    Alert, 
    ActivityIndicator,
    ScrollView 
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient'; // Ensure you have installed expo-linear-gradient
import apiClient from '~/api/client';

const CardDetail = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    
    // Parse the card object passed from the previous screen
    const [card, setCard] = useState(params.card ? JSON.parse(params.card) : null);
    
    const [loadingDefault, setLoadingDefault] = useState(false);
    const [loadingDelete, setLoadingDelete] = useState(false);

    if (!card) return null;

    // --- ACTIONS ---

    const handleSetDefault = async () => {
        setLoadingDefault(true);
        try {
            await apiClient.post(`/payment/default-card/${card.id}/`);
            
            // Update local state to reflect change
            setCard({ ...card, is_default: true });
            
            Alert.alert("Success", "This is now your default payment card.");
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "Failed to set default card.");
        } finally {
            setLoadingDefault(false);
        }
    };

    const handleDelete = () => {
        Alert.alert(
            "Remove Card",
            "Are you sure you want to remove this card? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        setLoadingDelete(true);
                        try {
                            await apiClient.delete(`payment/delete-card/${card.id}`);
                            Alert.alert("Removed", "Card removed successfully.", [
                                { text: "OK", onPress: () => router.back() }
                            ]);
                        } catch (error) {
                            console.error(error);
                            Alert.alert("Error", "Failed to remove card.");
                            setLoadingDelete(false);
                        }
                    }
                }
            ]
        );
    };

    // --- UI HELPERS ---

    const getCardGradient = (brand) => {
        const b = brand?.toLowerCase();
        if (b === 'visa') return ['#1A2980', '#26D0CE']; // Blue
        if (b === 'mastercard') return ['#eb3349', '#f45c43']; // Red/Orange
        return ['#434343', '#000000']; // Default Black/Grey
    };

    const getBrandIcon = (brand) => {
        const b = brand?.toLowerCase();
        if (b === 'visa') return 'credit-card'; // MCIs specific icons might differ, sticking to generic or text
        if (b === 'mastercard') return 'credit-card';
        return 'credit-card';
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <ScrollView contentContainerStyle={{ padding: 20 }}>
                
                {/* Visual Card Representation */}
                <LinearGradient
                    colors={getCardGradient(card.card_type)}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    className="w-full h-56 rounded-2xl p-6 justify-between shadow-xl mb-8"
                    style={{ elevation: 10 }}
                >
                    <View className="flex-row justify-between items-start">
                        <MaterialCommunityIcons name="chip" size={40} color="#FFD700" style={{ opacity: 0.8 }} />
                        <Text className="text-white font-bold text-lg uppercase italic tracking-wider">
                            {card.card_type}
                        </Text>
                    </View>

                    <View>
                        <Text className="text-white text-2xl font-bold tracking-[4px] shadow-sm">
                            •••• •••• •••• {card.card_no}
                        </Text>
                    </View>

                    <View className="flex-row justify-between items-end">
                        <View>
                            <Text className="text-gray-300 text-[10px] uppercase">Card Holder</Text>
                            <Text className="text-white font-medium text-sm tracking-wide">VALUED MEMBER</Text>
                        </View>
                        <View>
                            <Text className="text-gray-300 text-[10px] uppercase">Expires</Text>
                            <Text className="text-white font-medium text-sm">
                                {card.exp_month.toString().padStart(2, '0')}/{card.exp_year.toString().slice(-2)}
                            </Text>
                        </View>
                    </View>
                </LinearGradient>

                {/* Info Status */}
                <View className="bg-white p-4 rounded-xl border border-gray-100 mb-6 flex-row items-center">
                    <MaterialCommunityIcons 
                        name={card.is_default ? "check-circle" : "information-outline"} 
                        size={24} 
                        color={card.is_default ? "#4CAF50" : "gray"} 
                    />
                    <Text className="ml-3 text-gray-600 font-medium">
                        {card.is_default ? "This is your default payment method." : "This is a secondary payment method."}
                    </Text>
                </View>

                {/* Actions */}
                <View className="gap-4">
                    {/* Set Default Button */}
                    {!card.is_default && (
                        <TouchableOpacity
                            onPress={handleSetDefault}
                            disabled={loadingDefault}
                            className="bg-white border border-[#4CAF50] p-4 rounded-xl flex-row justify-center items-center"
                        >
                            {loadingDefault ? (
                                <ActivityIndicator color="#4CAF50" />
                            ) : (
                                <>
                                    <MaterialCommunityIcons name="star-outline" size={20} color="#4CAF50" />
                                    <Text className="text-[#4CAF50] font-bold text-base ml-2">Set as Default</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    )}

                    {/* Delete Button */}
                    <TouchableOpacity
                        onPress={handleDelete}
                        disabled={loadingDelete}
                        className="bg-white border border-red-100 p-4 rounded-xl flex-row justify-center items-center"
                    >
                        {loadingDelete ? (
                            <ActivityIndicator color="#EF4444" />
                        ) : (
                            <>
                                <MaterialCommunityIcons name="trash-can-outline" size={20} color="#EF4444" />
                                <Text className="text-red-500 font-bold text-base ml-2">Remove Card</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
};

export default CardDetail;