import React, { useState, useEffect, useRef } from 'react';
import { SafeAreaView, View, Text, FlatList, Dimensions, ActivityIndicator, StatusBar, ScrollView, TouchableOpacity } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '~/api/client';
import { useRouter } from 'expo-router';

// --- CONSTANTS ---
const PADDING = 12;
const { width: screenWidth } = Dimensions.get('window');
const cardWidth = screenWidth - PADDING * 3;
const ITEM_FULL_WIDTH = cardWidth + PADDING;

// --- COMPONENT: TIER CARD ---
const TierCard = ({ tier, nextTier, userPoints }) => {
    // 1. Correct Logic for Current Tier check
    const isCurrentTier = userPoints >= tier.start_point &&
        (tier.end_point === null || userPoints <= tier.end_point);

    let progressPercentage = 0;

    // 2. Corrected Calculation Logic
    if (isCurrentTier) {
        if (tier.end_point === null) {
            progressPercentage = 100;
        } else {
            const tierPointSpan = tier.end_point - tier.start_point;
            const userProgressInTier = userPoints - tier.start_point;

            // Prevent division by zero
            progressPercentage = tierPointSpan > 0 ? (userProgressInTier / tierPointSpan) * 100 : 0;
        }
    } else if (tier.end_point !== null && userPoints > tier.end_point) {
        // User has passed this tier completely
        progressPercentage = 100;
    }

    // 3. Text Logic
    const pointsToGoText = () => {
        if (!isCurrentTier && userPoints < tier.start_point) {
            return `Requires ${tier.start_point} bolts`;
        }


        if (isCurrentTier && tier.end_point === null) {
            return "You've reached the top tier!";
        }
        if (!isCurrentTier && userPoints > tier.end_point) return "Tier Completed";

        if (nextTier) {
            const pointsNeeded = nextTier.start_point - userPoints;
            return `${pointsNeeded} Bolts to ${nextTier.name}`;
        }

        return "Tier Completed";
    };

    // Use color from DB, fallback to gray
    const tierColor = tier.color || '#E0E0E0';

    return (
        <View
            style={{ width: cardWidth }}
            className="rounded-xl shadow-xl border border-gray-300 overflow-hidden"
        >
            <LinearGradient
                colors={['#FFFFFF', tierColor]} // Fixed: Use DB color
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ flex: 1, padding: 16, minHeight: 180 }}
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
                            style={{ width: `${Math.min(Math.max(progressPercentage, 0), 100)}%` }}
                        />
                    </View>
                    {isCurrentTier && (
                        <View
                            className="absolute"
                            style={{
                                left: `${Math.min(Math.max(progressPercentage - 5, 0), 92)}%`,
                                top: -14
                            }}
                        >
                            <MaterialIcons name="bolt" size={32} color="#facc15" />
                        </View>
                    )}
                </View>

                {/* Footer Points Range */}
                <View className="mt-6 flex-row justify-between items-end">
                    <Text className="text-gray-500 text-xs">
                        {tier.start_point} pts
                    </Text>
                    <Text className="text-gray-500 text-xs">
                        {tier.end_point ? `${tier.end_point} pts` : '∞ pts'}
                    </Text>
                </View>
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

                const tiersList = Array.isArray(tierRes.data.data) ? tierRes.data.data : [];
                setTiers(tiersList);
                setUserPoints(pointsRes.data.data.accumulated_points); // Use Accumulated

                // Set initial active index
                const currentIdx = tiersList.findIndex(
                    t => pointsRes.data.data.accumulated_points >= t.start_point &&
                        (t.end_point === null || pointsRes.data.data.accumulated_points <= t.end_point)
                );

                if (currentIdx !== -1) setActiveIndex(currentIdx);

            } catch (error) {
                console.error("Fetch Error:", error);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, []);

    // Handle Snap / Scroll Calculation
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

            {/* Header */}
            <View className="px-5 py-4 flex-row items-center border-b border-gray-100 bg-white">
                <TouchableOpacity onPress={() => router.back()} className="mr-4">
                    <MaterialIcons name="arrow-back" size={24} color="#333" />
                </TouchableOpacity>
                <View>
                    <Text className="text-xl font-bold text-gray-800">Membership Tiers</Text>
                    <Text className="text-xs text-gray-500">Swipe cards to view benefits</Text>
                </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
                {/* Horizontal Card List */}
                <View className="mt-6">
                    <FlatList
                        horizontal
                        data={tiers}
                        keyExtractor={(item) => item.id.toString()}
                        contentContainerStyle={{ paddingHorizontal: PADDING }}
                        renderItem={({ item, index }) => (
                            <View style={{ marginRight: PADDING }}>
                                <TierCard
                                    tier={item}
                                    nextTier={tiers[index + 1]}
                                    userPoints={userPoints}
                                />
                            </View>
                        )}
                        showsHorizontalScrollIndicator={false}
                        snapToInterval={ITEM_FULL_WIDTH}
                        decelerationRate="fast"
                        pagingEnabled // Snapping
                        snapToAlignment="start"
                        onViewableItemsChanged={onViewRef.current}
                        viewabilityConfig={viewConfigRef.current}
                        initialScrollIndex={activeIndex}
                        onScrollToIndexFailed={() => { }}
                    />
                </View>

                {/* Benefits Detail Section (Updates based on swipe) */}
                {currentTier && (
                    <View className="px-5 mt-8 pb-10">
                        <Text className="text-xl font-bold text-gray-800 mb-4">
                            {currentTier.name} Privileges
                        </Text>

                        <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                            {/* Standard Discount Benefit */}
                            {parseFloat(currentTier.discount_rate) > 0 && (
                                <>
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
                                </>
                            )}

                            {/* Dynamic Benefits from DB */}
                            {currentTier.benefits && currentTier.benefits.length > 0 ? (
                                currentTier.benefits.map((benefit, index) => (
                                    <View key={index} className="flex-row items-center mb-5">
                                        <View className="w-10 h-10 rounded-full bg-blue-100 items-center justify-center mr-4">
                                            <MaterialIcons name="star-outline" size={24} color="#1565C0" />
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
                                    <Text className="text-gray-500 flex-1">
                                        More benefits coming soon for this tier.
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Status Message */}
                        <View className="mt-6 items-center">
                            {userPoints >= currentTier.start_point && (currentTier.end_point === null || userPoints <= currentTier.end_point) ? (
                                <Text className="text-green-600 font-bold bg-green-50 px-4 py-2 rounded-full overflow-hidden text-center">
                                    You are currently enjoying these benefits
                                </Text>
                            ) : userPoints < currentTier.start_point ? (
                                <Text className="text-gray-400 font-medium text-center">
                                    Earn {currentTier.start_point - userPoints} more bolts to unlock
                                </Text>
                            ) : (
                                <Text className="text-gray-400 font-medium text-center">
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