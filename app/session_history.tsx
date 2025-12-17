import React, { useState, useCallback } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    FlatList,
    ActivityIndicator,
    RefreshControl,
    Image
} from 'react-native';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';

const SessionHistory = () => {
    const router = useRouter();
    const [sessions, setSessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // 1. Fetch History Data
    const fetchHistory = async () => {
        try {
            // Using the route you requested
            const response = await apiClient.get('/sessions'); 
            
            // Depending on how your controller paginates:
            // response.data.data (if paginated) OR response.data (if get())
            const data = response.data.data || response.data;
            setSessions(data);
        } catch (error) {
            console.error("History Error", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchHistory();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchHistory();
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-[#F5F5F5]">
                <ActivityIndicator size="large" color="#4CAF50" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-[#F5F5F5]">
            <Stack.Screen options={{ 
                headerTitle: "Session History", 
                headerShadowVisible: false,
                headerStyle: { backgroundColor: '#F5F5F5' }
            }} />

            <FlatList
                data={sessions}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={{ padding: 16 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                ListEmptyComponent={
                    <View className="items-center mt-20">
                        <MaterialIcons name="history" size={60} color="#CCC" />
                        <Text className="text-gray-400 mt-2 text-lg">No charging history found.</Text>
                    </View>
                }
                renderItem={({ item }) => <HistoryCard session={item} />}
            />
        </SafeAreaView>
    );
};

// --- CARD COMPONENT ---
const HistoryCard = ({ session }) => {
    
    // 1. Format Duration
    const startTime = new Date(session.start_time);
    const endTime = new Date(session.end_time);
    const diffMs = endTime - startTime;
    
    const minutes = Math.floor(diffMs / 60000);
    const seconds = Math.floor((diffMs % 60000) / 1000);
    
    // Handle cases where duration might be 0 or negative
    const durationText = minutes >= 0 
        ? `${minutes} minutes ${seconds} secs`
        : '0 minutes 0 secs';

    // 2. Format Vehicle & Specs
    const vehicle = session.vehicle;
    const model = vehicle?.model;
    const vehicleName = `${model?.brand?.name || ''} ${model?.name || 'Unknown'}`;
    const specs = `${model?.battery_capacity || 0} kWh (${model?.connector_type || 'Type 2'})`;

    // 3. Format Cost (Use net_cost if available, else cost)
    const finalCost = session.net_cost ? session.net_cost : session.cost;

    return (
        <View className="bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100">
            <View className="flex-row justify-between">
                
                {/* Left Side: Vehicle Info */}
                <View className="flex-1 mr-2">
                    <Text className="text-lg font-bold text-gray-900 leading-6">
                        {vehicleName}
                    </Text>
                    <Text className="text-gray-500 font-medium text-sm">
                        {vehicle?.license_plate}
                    </Text>
                    <Text className="text-gray-400 text-xs mt-0.5">
                        {specs}
                    </Text>
                    <Text className="text-gray-500 text-xs mt-2 font-medium" numberOfLines={1}>
                        {session.charger?.station?.name || "Unknown Station"}
                    </Text>
                </View>

                {/* Right Side: Cost & Status */}
                <View className="items-end">
                    <Text className="text-gray-400 text-[10px] mb-1">Completed</Text>
                    <View className="flex-row items-baseline">
                        <Text className="text-green-600 text-xs font-bold mr-1">MYR</Text>
                        <Text className="text-green-600 text-3xl font-bold">
                            {parseFloat(finalCost).toFixed(2)}
                        </Text>
                    </View>
                </View>
            </View>

            {/* Bottom Section: Duration & Battery */}
            <View className="mt-4 pt-4 items-center">
                <Text className="text-gray-400 text-[10px] uppercase tracking-wider mb-1">
                    Charge Duration
                </Text>
                <Text className="text-green-600 font-bold text-xl mb-1">
                    {durationText}
                </Text>
                
                <View className="flex-row items-center justify-center">
                    <MaterialCommunityIcons name="lightning-bolt" size={16} color="#4CAF50" />
                    <Text className="text-gray-500 text-sm font-medium ml-1">
                        {session.start_battery_percent}% <MaterialIcons name="arrow-forward" size={12} color="#9CA3AF" /> {session.end_battery_percent}%
                    </Text>
                </View>
            </View>
        </View>
    );
};

export default SessionHistory;