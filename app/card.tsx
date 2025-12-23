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
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '~/api/client';

const CardDetail = () => {
    const router = useRouter();
    const params = useLocalSearchParams();

    const [card, setCard] = useState(params.card ? JSON.parse(params.card) : null);

    const [loadingDefault, setLoadingDefault] = useState(false);
    const [loadingDelete, setLoadingDelete] = useState(false);

    if (!card) return null;

    const handleSetDefault = async () => {
        setLoadingDefault(true);
        try {
            await apiClient.post(`/payment/default-card/${card.id}/`);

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

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <ScrollView contentContainerStyle={{ padding: 20 }}>

                <View
                    className="w-full h-56 rounded-2xl p-6 justify-between mb-8  bg-gray-300"
                >
                    <View className="flex-row justify-between items-start">
                        <Text className=" font-bold text-lg uppercase italic tracking-wider">
                            {card.card_type}
                        </Text>
                    </View>

                    <View>
                        <Text className=" text-2xl font-bold tracking-[4px]">
                            •••• •••• •••• {card.card_no}
                        </Text>
                    </View>

                    <View className="flex-row justify-between items-end">

                        <View>
                            <Text className=" text-[10px] uppercase">Expires</Text>
                            <Text className=" font-medium text-sm">
                                {card.exp_month.toString().padStart(2, '0')}/{card.exp_year.toString().slice(-2)}
                            </Text>
                        </View>
                    </View>
                </View>
                {card.is_default && (
                    <View className="bg-white p-4 rounded-xl border border-gray-100 mb-6 flex-row items-center">
                        <MaterialCommunityIcons
                            name={card.is_default ? "check-circle" : "information-outline"}
                            size={24}
                            color={card.is_default ? "#4CAF50" : "gray"}
                        />

                        <Text className="ml-3 text-gray-600 font-medium">This is your default card.</Text>

                    </View>)}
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