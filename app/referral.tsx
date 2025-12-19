import React, { useState, useEffect } from 'react';
import { 
    ScrollView,
    SafeAreaView, 
    View, 
    Text, 
    TouchableOpacity, 
    FlatList, 
    Image, 
    ActivityIndicator, 
    Alert 
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';

const Referral = () => {
    const router = useRouter();
    const { user } = useAuth();
    
    const [loading, setLoading] = useState(true);
    const [referrals, setReferrals] = useState([]);
    const [referCode, setReferCode] = useState(user?.refer_code || "");

    const fetchReferrals = async () => {
        try {
            const response = await apiClient.get('/referrals');
            setReferrals(response.data.data);
            setReferCode(response.data.refer_code);
        } catch (error) {
            console.error("Referral fetch error", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReferrals();
    }, []);

    const renderFriend = ({ item }) => (
        <View className="bg-white rounded-2xl p-4 mb-3 flex-row items-center shadow-sm border border-gray-100">
            <Text className="ml-4 text-lg font-bold text-gray-800">{item.full_name}</Text>
        </View>
    );

    if (loading) {
        return <View className="flex-1 justify-center"><ActivityIndicator color="#4CAF50" /></View>;
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <Stack.Screen options={{ headerTitle: "Referral", headerShadowVisible: false }} />
            
            <ScrollView contentContainerStyle={{ padding: 20 }}>
                {/* Referral Code Card */}
                <View className="bg-white rounded-2xl border-2 border-[#4CAF50] p-8 items-center shadow-lg mb-8">
                    <Text className="text-2xl font-bold text-gray-900 text-center tracking-widest mb-6" numberOfLines={1}>
                        {referCode}
                    </Text>
                    
                    <TouchableOpacity 
                        onPress={() => {}}
                        className="bg-[#4CAF50] w-full py-4 rounded-xl items-center"
                    >
                        <Text className="text-white font-bold text-lg">Copy Code</Text>
                    </TouchableOpacity>
                </View>

                {/* List Header */}
                <Text className="text-2xl font-bold text-gray-900 mb-4">Referred Friend</Text>

                {/* Referral List */}
                <FlatList
                    data={referrals}
                    keyExtractor={(item) => item.id.toString()}
                    scrollEnabled={false} // Since we are inside a ScrollView
                    renderItem={renderFriend}
                    ListEmptyComponent={
                        <Text className="text-gray-400 italic text-center mt-4">
                            You haven't referred any friends yet.
                        </Text>
                    }
                />
            </ScrollView>
        </SafeAreaView>
    );
};

export default Referral;