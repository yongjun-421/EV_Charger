import React, { useEffect, useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    StatusBar,
    RefreshControl,
    Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';

const Voucher = () => {
    const router = useRouter();
    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // 1. Fetch Active Vouchers
    const fetchVouchers = async () => {
        try {
            // Mapping to your controller method: myActiveVouchers
            const response = await apiClient.get('/my-active-vouchers');
            setVouchers(response.data.data);
        } catch (error) {
            console.error("Error fetching wallet", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchVouchers();
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        fetchVouchers();
    };

    const handleUseVoucher = (voucher) => {
        // Logic to apply voucher (e.g. Navigate to Charging Screen or Show QR)
        Alert.alert(
            "Use Voucher", 
            `Do you want to apply "${voucher.claimed_voucher_name}"?`,
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Use Now", 
                    onPress: () => {
                        // Here you would typically navigate to the scanner or charging flow
                        // passing the voucher ID
                        Alert.alert("Applied", "Voucher applied to your session.");
                    } 
                }
            ]
        );
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <StatusBar barStyle="dark-content" />

            {/* Header */}
            <View className="px-5 py-4 bg-white border-b border-gray-100">
                <Text className="text-2xl font-bold text-gray-800">My Vouchers</Text>
                <Text className="text-gray-500 text-sm">Valid items ready to be used</Text>
            </View>

            {/* List */}
            <FlatList
                data={vouchers}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                ListEmptyComponent={
                    <View className="items-center justify-center mt-20">
                        <View className="bg-gray-100 p-6 rounded-full mb-4">
                            <MaterialCommunityIcons name="ticket-outline" size={40} color="#9CA3AF" />
                        </View>
                        <Text className="text-gray-500 font-medium text-lg">Your wallet is empty</Text>
                        <TouchableOpacity 
                            onPress={() => router.push('/voucher')} // Navigate to Shop
                            className="mt-4 bg-green-50 px-6 py-2 rounded-full border border-green-100"
                        >
                            <Text className="text-green-600 font-bold">Find Vouchers</Text>
                        </TouchableOpacity>
                    </View>
                }
                renderItem={({ item }) => (
                    <WalletVoucherCard 
                        voucher={item} 
                        onPress={() => handleUseVoucher(item)} 
                    />
                )}
            />
        </SafeAreaView>
    );
};

// --- WALLET CARD COMPONENT ---
const WalletVoucherCard = ({ voucher, onPress }) => {
    
    // Formatting Dates
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    };

    // Formatting Title
    const title = voucher.claimed_discount_type === 'percentage'
        ? `${parseInt(voucher.claimed_discount_value)}%`
        : `RM${parseInt(voucher.claimed_discount_value)}`;

    return (
        <View className="flex-row bg-white rounded-xl mb-4 shadow-sm border border-gray-200 overflow-hidden h-28">
            
            {/* Left Side: Visual Stub */}
            <View className="bg-[#4CAF50] w-[90px] items-center justify-center p-2 relative">
                {/* Dashed Line Decoration */}
                <View className="absolute right-[-6px] top-0 bottom-0 w-[12px] bg-white rounded-l-full z-10" />
                <View className="absolute right-[-1px] top-0 bottom-0 w-[2px] border-r-2 border-dashed border-gray-300" />

                <Text className="text-white font-extrabold text-2xl">{title}</Text>
                <Text className="text-white text-xs font-medium opacity-90">OFF</Text>
            </View>

            {/* Right Side: Details */}
            <View className="flex-1 p-3 pl-5 justify-between">
                <View>
                    <Text className="text-gray-800 font-bold text-base leading-5" numberOfLines={2}>
                        {voucher.claimed_voucher_name}
                    </Text>
                    
                    {parseFloat(voucher.claimed_min_spend) > 0 ? (
                        <Text className="text-gray-500 text-xs mt-1">
                            Min spend RM{parseInt(voucher.claimed_min_spend)}
                        </Text>
                    ) : (
                        <Text className="text-gray-500 text-xs mt-1">No min spend</Text>
                    )}
                </View>

                <View className="flex-row justify-between items-end">
                    <View className="flex-row items-center">
                        <MaterialCommunityIcons name="clock-outline" size={12} color="#EF4444" />
                        <Text className="text-red-500 text-[10px] ml-1 font-medium">
                            Expires {formatDate(voucher.expiry_date)}
                        </Text>
                    </View>

                    <TouchableOpacity 
                        onPress={onPress}
                        className="bg-gray-900 px-4 py-1.5 rounded-lg"
                    >
                        <Text className="text-white text-xs font-bold">USE</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
};

export default Voucher;