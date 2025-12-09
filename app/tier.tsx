import { useState, useEffect, useRef } from 'react';
import { SafeAreaView, View, Text, FlatList, Dimensions, ActivityIndicator, StatusBar, ScrollView } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '~/api/client';
import { useRouter } from 'expo-router';

// --- CONSTANTS ---
const { width: screenWidth } = Dimensions.get('window');
const PADDING = 20;
const CARD_WIDTH = screenWidth - (PADDING * 2);

// --- COMPONENT: TIER CARD (Same Design) ---
const TierCard = ({ tier, nextTier, userPoints }) => {
    // Logic: Is this the current tier?
    const isCurrentTier = userPoints >= tier.start_point &&
        (tier.end_point === null || userPoints <= tier.end_point);

    // Calculate Progress
    let progressPercentage = 0;
    const endPoint = tier.end_point || (tier.start_point * 2); // Fallback for highest tier

    if (isCurrentTier) {
        const tierPointSpan = endPoint - tier.start_point;
        const userProgressInTier = userPoints - tier.start_point;
        progressPercentage = tierPointSpan > 0 ? (userProgressInTier / tierPointSpan) * 100 : 100;
    } else if (userPoints > endPoint) {
        progressPercentage = 100;
    }

    // Gradient Helper
    const getGradientColor = (name) => {
        const n = name.toLowerCase();
        if (n.includes('bronze')) return '#BAE491';
        if (n.includes('silver')) return '#83C971';
        if (n.includes('gold')) return '#4CAF50';
        return '#F5F5F5';
    };

    const pointsToGoText = () => {
        if (!isCurrentTier && userPoints < tier.start_point) return `Requires ${tier.start_point} bolts`;
        if (!isCurrentTier && userPoints > endPoint) return "Tier Completed";
        if (nextTier) {
            return `${nextTier.start_point - userPoints} Bolts to ${nextTier.name}`;
        }
        return "You've reached the top tier!";
    };

    return (
        <View
            style={{ width: CARD_WIDTH }}
            className="rounded-xl shadow-xl border border-gray-300 overflow-hidden mr-4"
        >
            <LinearGradient
                colors={['#ffffff', getGradientColor(tier.name)]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ flex: 1, padding: 20 }}
            >
                {isCurrentTier && (
                    <View className="absolute top-0 left-0 bg-[#4CAF50] px-3 py-1 rounded-br-xl z-10">
                        <Text className="text-white text-xs font-bold">MY TIER</Text>
                    </View>
                )}

                <View className="mt-4">
                    <Text className="text-2xl font-bold text-gray-800">{tier.name}</Text>
                    <Text className="text-gray-500 mt-1">{pointsToGoText()}</Text>
                </View>

                {/* Progress Bar */}
                <View className="mt-6 relative items-center">
                    <View className="w-full h-2 bg-white rounded-full overflow-hidden">
                        <View
                            className="h-2 bg-[#4CAF50] rounded-full"
                            style={{ width: `${Math.min(progressPercentage, 100)}%` }}
                        />
                    </View>
                    {isCurrentTier && (
                        <View
                            className="absolute"
                            style={{
                                left: `${Math.min(Math.max(0, progressPercentage - 6), 92)}%`,
                                top: -14
                            }}
                        >
                            <MaterialIcons name="bolt" size={32} color="#facc15" />
                        </View>
                    )}
                </View>
                {tier.end_point != null ? (
                    <View className="mt-6 flex-row justify-between items-end">

                        <Text className="text-gray-300 text-xs">
                            {tier.start_point} pts
                        </Text>
                        <Text className="text-gray-300 text-xs">
                            {tier.end_point ? `${tier.end_point} pts` : '∞ pts'}
                        </Text>
                    </View>
                ) : (
                    <View className="mt-6 flex-row justify-between items-end">
                        <Text className="text-gray-300 text-xs">
                            {tier.start_point} pts and above
                        </Text>
                    </View>)}
            </LinearGradient>
        </View>
    );
};

// --- MAIN SCREEN ---
const MembershipTier = () => {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [tiers, setTiers] = useState([]);
    const [userPoints, setUserPoints] = useState(0);
    const [activeIndex, setActiveIndex] = useState(0);

    // Fetch Data
    useEffect(() => {
        const loadData = async () => {
            try {
                const [tierRes, pointsRes] = await Promise.all([
                    apiClient.get('/membership-tiers'),
                    apiClient.get('/my-points')
                ]);
                setTiers(tierRes.data.data);
                setUserPoints(pointsRes.data.data.accumulated_points);

                // Set initial active index to user's current tier
                const currentIdx = tierRes.data.data.findIndex(
                    t => pointsRes.data.data.accumulated_points >= t.start_point &&
                        (t.end_point === null || pointsRes.data.data.accumulated_points <= t.end_point)
                );
                if (currentIdx !== -1) setActiveIndex(currentIdx);

            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    const onViewRef = useRef(({ viewableItems }) => {
        if (viewableItems.length > 0) {
            setActiveIndex(viewableItems[0].index);
        }
    });
    const viewConfigRef = useRef({ viewAreaCoveragePercentThreshold: 50 });

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    const currentTier = tiers[activeIndex];

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <StatusBar barStyle="dark-content" />

            <View className="p-5 pb-2">
                <Text className="text-2xl font-bold text-gray-800">Membership Tiers</Text>
                <Text className="text-gray-500">Swipe to see benefits for each level</Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
                {/* Horizontal Card List */}
                <View className="mt-4">
                    <FlatList
                        horizontal
                        data={tiers}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item, index }) => (
                            <View style={{ marginLeft: index === 0 ? PADDING : 0, marginRight: index === tiers.length - 1 ? PADDING : 0 }}>
                                <TierCard
                                    tier={item}
                                    nextTier={tiers[index + 1]}
                                    userPoints={userPoints}
                                />
                            </View>
                        )}
                        showsHorizontalScrollIndicator={false}
                        snapToInterval={CARD_WIDTH + 16} // Card width + margin
                        decelerationRate="fast"
                        pagingEnabled={false} // False gives better "carousel" feel with custom snapping
                        snapToAlignment="start"
                        onViewableItemsChanged={onViewRef.current}
                        viewabilityConfig={viewConfigRef.current}
                        initialScrollIndex={activeIndex}
                        onScrollToIndexFailed={() => { }}
                    />
                </View>
                {/* TODO */}
                {/* Benefits Detail Section (Updates based on swipe) */}
                {currentTier && (
                    <View className="px-5 mt-8 pb-10">
                        <Text className="text-xl font-bold text-gray-800 mb-4">
                            {currentTier.name} Privileges
                        </Text>

                        <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                            {/* Standard Discount Benefit */}
                            <View className="flex-row items-center mb-5">
                                <View className="w-10 h-10 rounded-full bg-green-100 items-center justify-center mr-4">
                                    <MaterialCommunityIcons name="tag-outline" size={24} color="#2E7D32" />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-base font-bold text-gray-800">Charging Discount</Text>
                                    <Text className="text-gray-500 text-sm">
                                        Get {parseInt(currentTier.discount_rate)}% off every charging session.
                                    </Text>
                                </View>
                            </View>

                            <View className="h-px bg-gray-100 mb-5" />

                            {/* Dynamic Benefits from DB */}
                            {currentTier.benefits && currentTier.benefits.length > 0 ? (
                                currentTier.benefits.map((benefit, index) => (
                                    <View key={index} className="flex-row items-center mb-5">
                                        <View className="w-10 h-10 rounded-full bg-blue-100 items-center justify-center mr-4">
                                            <MaterialCommunityIcons name="star-outline" size={24} color="#1565C0" />
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-base font-bold text-gray-800">Exclusive Benefit</Text>
                                            <Text className="text-gray-500 text-sm">{benefit.benefit}</Text>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                <View className="flex-row items-center">
                                    <View className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-4">
                                        <MaterialIcons name="info-outline" size={24} color="gray" />
                                    </View>
                                    <Text className="text-gray-500">More benefits coming soon for this tier.</Text>
                                </View>
                            )}
                        </View>

                        {/* Status Message */}
                        <View className="mt-6 items-center">
                            {userPoints >= currentTier.start_point && (currentTier.end_point === null || userPoints <= currentTier.end_point) ? (
                                <Text className="text-green-600 font-bold bg-green-50 px-4 py-2 rounded-full">
                                    You are currently enjoying these benefits
                                </Text>
                            ) : userPoints < currentTier.start_point ? (
                                <Text className="text-gray-400 font-medium">
                                    Earn {currentTier.start_point - userPoints} more bolts to unlock
                                </Text>
                            ) : (
                                <Text className="text-gray-400 font-medium">
                                    Tier Completed
                                </Text>
                            )}
                        </View>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
};

export default MembershipTier;