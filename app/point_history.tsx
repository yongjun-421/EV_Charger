import React, { useEffect, useState } from 'react';
import { 
    SafeAreaView, 
    View, 
    Text, 
    FlatList, 
    ActivityIndicator, 
    StatusBar,
    Image 
} from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import apiClient from '~/api/client';

const PointHistory = () => {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [balance, setBalance] = useState({ available: 0, accumulated: 0 });
    const [history, setHistory] = useState([]);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [balanceRes, historyRes] = await Promise.all([
                apiClient.get('/my-points'),
                apiClient.get('/point-history')
            ]);
            
            setBalance({
                available: balanceRes.data.data.available_points,
                accumulated: balanceRes.data.data.accumulated_points
            });
            setHistory(historyRes.data.data);
        } catch (error) {
            console.error("Failed to load point history", error);
        } finally {
            setLoading(false);
        }
    };

    const renderItem = ({ item }) => {
        const isPositive = item.points > 0;
        
        return (
            <View className="bg-white p-4 mb-3 rounded-xl flex-row items-center justify-between shadow-sm border border-gray-100">
                <View className="flex-row items-center flex-1">
                    {/* Icon based on earning vs spending */}
                    <View className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${isPositive ? 'bg-green-100' : 'bg-red-100'}`}>
                        <MaterialCommunityIcons 
                            name={isPositive ? "arrow-down-left" : "arrow-up-right"} 
                            size={20} 
                            color={isPositive ? "#2E7D32" : "#C62828"} 
                        />
                    </View>
                    
                    <View className="flex-1">
                        <Text className="text-gray-800 font-bold text-base">{item.description}</Text>
                        <Text className="text-gray-400 text-xs">
                            {new Date(item.created_at).toLocaleString()}
                        </Text>
                    </View>
                </View>

                <Text className={`font-bold text-lg ${isPositive ? 'text-green-600' : 'text-red-500'}`}>
                    {isPositive ? '+' : ''}{item.points}
                </Text>
            </View>
        );
    };

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <StatusBar barStyle="dark-content" />
            
            {/* Header / Balance Card */}
            <View className="bg-white p-6 pb-8 rounded-b-[30px] shadow-sm z-10">
                <View className="flex-row items-center mb-4">
                    <MaterialIcons name="arrow-back" size={24} color="#333" onPress={() => router.back()} />
                    <Text className="text-xl font-bold text-gray-800 ml-4">My Points</Text>
                </View>

                <View className="bg-[#4CAF50] rounded-2xl p-6 shadow-lg flex-row justify-between items-center relative overflow-hidden">
                    {/* Background Pattern */}
                    <MaterialCommunityIcons name="bolt" size={120} color="white" style={{ position: 'absolute', right: -20, bottom: -20, opacity: 0.15 }} />
                    
                    <View>
                        <Text className="text-green-100 font-medium text-sm uppercase tracking-wider">Available Balance</Text>
                        <Text className="text-white text-4xl font-bold mt-1">{balance.available}</Text>
                        <Text className="text-green-100 text-xs mt-1">Lifetime Earned: {balance.accumulated}</Text>
                    </View>

                    <View className="bg-white/20 p-3 rounded-full">
                         <MaterialIcons name="redeem" size={28} color="white" />
                    </View>
                </View>
            </View>

            {/* Transaction List */}
            <View className="flex-1 px-5 pt-6">
                <Text className="text-gray-800 font-bold text-lg mb-4">Transaction History</Text>
                
                <FlatList
                    data={history}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderItem}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 20 }}
                    ListEmptyComponent={
                        <View className="items-center mt-10">
                            <MaterialCommunityIcons name="history" size={48} color="#ccc" />
                            <Text className="text-gray-400 mt-2">No history yet.</Text>
                        </View>
                    }
                />
            </View>
        </SafeAreaView>
    );
};

export default PointHistory;