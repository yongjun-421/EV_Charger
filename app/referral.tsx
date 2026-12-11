import React, { useState, useEffect, useRef } from 'react';
import { 
    ScrollView,
    SafeAreaView, 
    View, 
    Text, 
    TouchableOpacity, 
    FlatList, 
    ActivityIndicator,
} from 'react-native';
import { Stack } from 'expo-router';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';
import { copyReferralCode } from '~/services/ClipboardService';

const Referral = () => {
    const { user, token } = useAuth();
    const owner = user && token ? `${user.id}:${token}` : null;
    const currentOwner = useRef(owner);
    currentOwner.current = owner;
    
    const [loading, setLoading] = useState(true);
    const [referrals, setReferrals] = useState([]);
    const [referCode, setReferCode] = useState('');
    const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
    const [loadError, setLoadError] = useState('');
    const [copyMessage, setCopyMessage] = useState('');
    const [copyFailed, setCopyFailed] = useState(false);
    const [revision, setRevision] = useState(0);

    useEffect(() => {
      let current = true;
      setLoading(!!owner);
      setLoadedOwner(null);
      setReferCode('');
      setReferrals([]);
      setLoadError('');
      setCopyMessage('');
      setCopyFailed(false);
      if (!owner) return () => { current = false; };
      const fetchReferrals = async () => {
        try {
            const response = await apiClient.get('/referrals');
            if (!current) return;
            if (!Array.isArray(response.data?.data) || typeof response.data.refer_code !== 'string' || !response.data.refer_code.trim()) {
                throw new Error('Incomplete referral information');
            }
            setReferrals(response.data.data);
            setReferCode(response.data.refer_code.trim());
        } catch {
            if (current) setLoadError('Could not load your referral information. Check your connection and try again.');
        } finally {
            if (current) { setLoadedOwner(owner); setLoading(false); }
        }
      };
      void fetchReferrals();
      return () => { current = false; };
    }, [owner, revision]);

    const handleCopy = () => {
        if (!owner || currentOwner.current !== owner || loadedOwner !== owner || loading || loadError) return;
        try {
            copyReferralCode(referCode);
            setCopyFailed(false);
            setCopyMessage('Code copied. You can paste it into a message.');
        } catch {
            setCopyFailed(true);
            setCopyMessage('Could not copy your code. Try again, or press and hold the code to copy it.');
        }
    };

    const renderFriend = ({ item }) => (
        <View className="bg-white rounded-2xl p-4 mb-3 flex-row items-center shadow-sm border border-gray-100">
            <Text className="ml-4 text-lg font-bold text-gray-800">{item.full_name}</Text>
        </View>
    );

    if (!owner) {
        return <SafeAreaView className="flex-1 bg-gray-50 p-5"><Text>Please sign in to view your referral code.</Text></SafeAreaView>;
    }
    if (loading || loadedOwner !== owner) {
        return <View className="flex-1 justify-center"><ActivityIndicator color="#4CAF50" /></View>;
    }
    if (loadError) {
        return <SafeAreaView className="flex-1 bg-gray-50 p-5">
            <Stack.Screen options={{ headerTitle: 'Referral' }} />
            <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-4">{loadError}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setRevision(value => value + 1)} className="bg-green-100 p-4 rounded-xl">
                <Text>Try again</Text>
            </TouchableOpacity>
        </SafeAreaView>;
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <Stack.Screen options={{ headerTitle: "Referral", headerShadowVisible: false }} />
            
            <ScrollView contentContainerStyle={{ padding: 20 }}>
                {/* Referral Code Card */}
                <View className="bg-white rounded-2xl border-2 border-[#4CAF50] p-8 items-center shadow-lg mb-8">
                    <Text selectable className="text-2xl font-bold text-gray-900 text-center tracking-widest mb-6" numberOfLines={1}>
                        {referCode}
                    </Text>
                    
                    <TouchableOpacity 
                        accessibilityRole="button"
                        accessibilityLabel="Copy referral code"
                        onPress={handleCopy}
                        disabled={!referCode}
                        className="bg-[#4CAF50] w-full py-4 rounded-xl items-center"
                    >
                        <Text className="text-white font-bold text-lg">Copy Code</Text>
                    </TouchableOpacity>
                    {!!copyMessage && <Text accessibilityLiveRegion="polite" className={`mt-3 text-center ${copyFailed ? 'text-amber-800' : 'text-green-800'}`}>
                        {copyMessage}
                    </Text>}
                </View>

                {/* List Header */}
                <Text className="text-2xl font-bold text-gray-900 mb-4">Referred Friend</Text>

                {/* Referral List */}
                <FlatList
                    data={referrals}
                    keyExtractor={(item) => item.id.toString()}
                    scrollEnabled={false} 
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
