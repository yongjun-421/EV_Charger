import React, { useState, useCallback } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView, ScrollView, Text, View, TouchableOpacity, FlatList, Dimensions, ActivityIndicator, RefreshControl } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';
import ReportModal from '~/components/Modal/ReportModal';


const PADDING = 12;
const { width: screenWidth } = Dimensions.get('window');
const cardWidth = screenWidth - PADDING * 3;
const ITEM_FULL_WIDTH = cardWidth + PADDING;

const calculateDaysLeft = (endDate) => {
    if (!endDate) return 0;
    const end = new Date(endDate);
    const now = new Date();
    if (end < now) return 0;
    const diffTime = end.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const profileMenus = [
    { id: '1', name: 'My Vehicles', icon: 'directions-car', path: '/myvehicles' },
    { id: '3', name: 'Notification', icon: 'notifications', path: '/notification/notificationList' },
    { id: '4', name: 'Help and Support', icon: 'help', path: '/faq' },
    { id: '17', name: 'Session History', icon: 'history', path: '/session_history', },
    { id: '18', name: 'Referral', icon: 'group', path: '/referral', },
];

const TierCard = ({ tier, nextTier, userPoints, cardWidth }) => {
    const isCurrentTier = userPoints >= tier.start_point &&
        (tier.end_point === null || userPoints <= tier.end_point);

    let progressPercentage = 0;

    if (isCurrentTier) {
        if (tier.end_point === null) {
            progressPercentage = 100;
        } else {
            const tierPointSpan = tier.end_point - tier.start_point;
            const userProgressInTier = userPoints - tier.start_point;

            progressPercentage = tierPointSpan > 0 ? (userProgressInTier / tierPointSpan) * 100 : 0;
        }
    } else if (tier.end_point !== null && userPoints > tier.end_point) {
        progressPercentage = 100;
    }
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

    const tierColor = tier.color || '#F5F5F5';

    return (
        <View className='rounded-xl shadow-xl border border-gray-300 overflow-hidden'>
            <LinearGradient colors={['#F5F5F5', tierColor]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}>
                <View style={{ width: cardWidth }} className=" rounded-xl p-4 relative overflow-hidden">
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
                        <View className="w-full h-2 bg-white rounded-full">
                            <View className="h-2 bg-[#4CAF50] rounded-full" style={{ width: `${progressPercentage}%` }} />
                            {/* <View className="h-2 bg-[#4CAF50] rounded-full" style={{ width: `${Math.min(progressPercentage, 100)}%` }} /> */}
                        </View>
                        {/* Only show the bolt icon on the current tier's progress bar */}
                        {isCurrentTier && (
                            // <View className="absolute" style={{ left: `${Math.min(Math.max(0, progressPercentage - 6), 92)}%`, top: -14 }}>
                            <View className="absolute" style={{ left: `${Math.min(Math.max(0, progressPercentage - 2), 95)}%`, top: -14 }}>
                                <MaterialIcons name="bolt" size={32} color="#facc15" />
                            </View>
                        )}
                    </View>

                    {/* Benefits Pills */}
                    <View className="flex-row mt-6 flex-wrap">
                        {/* Discount Rate from Tier */}
                        {parseFloat(tier.discount_rate) > 0 && (
                            <View className="bg-[#4CAF50] rounded-full px-3 py-1 mr-2 mb-2">
                                <Text className="text-white text-xs font-semibold">{parseInt(tier.discount_rate)}% Discount</Text>
                            </View>
                        )}

                        {/* Extra Benefits from Relationship */}

                    </View>
                    <TouchableOpacity className="absolute bottom-4 right-4" onPress={() => router.push('/tier')}>
                        <Text className="text-gray-700 font-light">
                            View Details <MaterialIcons name="chevron-right" size={12} />
                        </Text>
                    </TouchableOpacity>
                </View>
            </LinearGradient>
        </View>
    );
};


const AccountStat = ({ iconName, value, label, onPress }) => (
    <TouchableOpacity className="items-center flex-1" onPress={onPress}>
        <View className="bg-[#4CAF50] w-14 h-14 rounded-full justify-center items-center mb-2">
            <MaterialIcons name={iconName} size={28} color="white" />
        </View>
        <Text className="font-bold text-lg text-green-700">{value}</Text>
        <Text className="text-gray-500 text-sm">{label}</Text>
    </TouchableOpacity>
);

const Profile = () => {

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [membership, setMembership] = useState(null);
    const [tiersData, setTiersData] = useState([]);
    const [userTierRecord, setUserTierRecord] = useState(null);
    const [pointsData, setPointsData] = useState({ accumulated: 0, available: 0 });
    const [walletBalance, setWalletBalance] = useState('0.00');
    const [activeVoucherCount, setActiveVoucherCount] = useState(0);

    const [modalVisibile, setModalVisible] = useState(false);

    const fetchData = async () => {
        try {
            const [memRes, tiersRes, userTierRes, pointsRes, walletRes, vouchersRes] = await Promise.all([
                apiClient.get('/my-plan'),
                apiClient.get('/membership-tiers'),
                apiClient.get('/my-tier'),
                apiClient.get('/my-points'),
                apiClient.get('/wallet'),
                apiClient.get('/my-vouchers')
            ]);

            setMembership(memRes.data.data);
            const tiers = Array.isArray(tiersRes.data.data) ? tiersRes.data.data : [];
            setTiersData(tiers);
            console.log("User Tier Record:", userTierRes.data.data);
            console.log("Tiers Data:", tiers);
            setUserTierRecord(userTierRes.data.data);

            setPointsData({
                accumulated: pointsRes.data.data.accumulated_points,
                available: pointsRes.data.data.available_points
            });
            setWalletBalance(walletRes.data.data.balance);
            setActiveVoucherCount(vouchersRes.data.data.length);
        } catch (error) {
            console.error("Profile Fetch Error:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const daysLeft = membership ? calculateDaysLeft(membership.end_date) : 0;
    const isMembershipActive = daysLeft > 0;

    let currentUserTierIndex = 0;

    if (userTierRecord && userTierRecord.membership_tier_id) {
        currentUserTierIndex = (tiersData || []).findIndex(
            (t) => t.id === userTierRecord.membership_tier_id
        );
    } else {
        currentUserTierIndex = (tiersData || []).findIndex(
            (tier) => pointsData.accumulated >= tier.start_point &&
                (tier.end_point === null || pointsData.accumulated <= tier.end_point)
        );
    }
    const initialIndex = Math.max(0, currentUserTierIndex);

    const getItemLayout = (data, index) => ({
        length: ITEM_FULL_WIDTH,
        offset: ITEM_FULL_WIDTH * index,
        index,
    });

    // Feedback
    const submit = (data) => {
        submitFeedback(data.selectedOption, data.description);
        setModalVisible(false);
    };

    const submitFeedback = (reason, description) => {
        const feedbackData = {
            member_id: 1,
            reason: reason,
            description: description
        };
        apiClient.post('/feedbacks', feedbackData)
            .then(() => console.log("Report submitted"))
            .catch(err => console.error("Report failed", err));
    };

    const handleNavigation = (path) => router.push(path);

    if (loading && !refreshing) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-100">
                <ActivityIndicator size="large" color="#4CAF50" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-100">
            <ScrollView showsVerticalScrollIndicator={false}
                nestedScrollEnabled={true}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                contentContainerStyle={{ paddingBottom: 50 }}>
                <View className="px-4 ">
                    <View className="flex-row justify-between items-center">
                        <View className='flex-row justify-start items-baseline'>
                            <View>
                                <Text className="text-xl font-bold text-gray-800">
                                    {isMembershipActive ? membership.plan_name : 'No Active Plan'}
                                </Text>
                                {isMembershipActive && (
                                    <Text className="text-gray-500">{daysLeft} Days Left</Text>
                                )}
                            </View>
                            <View className="flex-row items-center">
                                <View className={`rounded-full px-3 py-1 mx-4 ${isMembershipActive ? 'bg-[#4CAF50]' : 'bg-gray-400'}`}>
                                    <Text className="text-white text-xs font-bold">
                                        {isMembershipActive ? 'ACTIVE' : 'INACTIVE'}
                                    </Text>
                                </View>
                            </View>
                        </View>
                        <TouchableOpacity className='justify-items-end' onPress={() => router.push('/membership')}>
                            <Text className="text-green-600 font-normal">
                                {isMembershipActive ? 'Extend Now' : 'Subscribe Now'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Horizontally Scrollable Tiers */}
                <View >
                    <FlatList
                        horizontal
                        data={tiersData}
                        keyExtractor={item => item.id.toString()}
                        initialScrollIndex={initialIndex}
                        getItemLayout={getItemLayout}
                        pagingEnabled
                        snapToAlignment="start"
                        decelerationRate="fast"
                        snapToInterval={ITEM_FULL_WIDTH}
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: PADDING, paddingVertical: 16 }}
                        onScrollToIndexFailed={() => { }}
                        renderItem={({ item, index }) => (
                            <View style={{ marginRight: PADDING }}>
                                <TierCard
                                    tier={item}
                                    nextTier={tiersData[index + 1]}
                                    userPoints={pointsData.accumulated}
                                    cardWidth={cardWidth}
                                />
                            </View>
                        )}
                    />
                </View>

                <View className="px-4 mt-2">
                    <Text className="text-xl font-bold text-gray-800 mb-3">My Account</Text>
                    <View className="bg-[#D8EBCC] rounded-2xl p-4 flex-row justify-around items-center">
                        <AccountStat
                            iconName="account-balance-wallet"
                            value={walletBalance}
                            label="Wallet (MYR)"
                            onPress={() => router.push('/wallet')}
                        />
                        <View className="w-px h-16 bg-[#4CAF50]" />
                        <AccountStat
                            iconName="bolt"
                            value={pointsData.available}
                            label="Bolts"
                            onPress={() => router.push('../point_history')}
                        />
                        <View className="w-px h-16 bg-[#4CAF50]" />
                        <AccountStat
                            iconName="redeem"
                            value={activeVoucherCount}
                            label="Vouchers"
                            onPress={() => router.push('/voucher')}
                        />
                    </View>
                </View>

                <View className="px-4 mt-6 pb-6">
                    {profileMenus.map((item) => (
                        <TouchableOpacity key={item.id} onPress={() => handleNavigation(item.path)} className="flex-row items-center justify-between bg-white rounded-xl p-4 mb-3 shadow-sm">
                            <View className="flex-row items-center">
                                {/* --- FIX 4: Use the dynamic item.icon from the data --- */}
                                <MaterialIcons name={item.icon} size={24} color="#4B5563" style={{ width: 28 }} />
                                <Text className="text-lg text-gray-800 ml-4 font-medium">{item.name}</Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={22} color="#9CA3AF" />
                        </TouchableOpacity>
                    ))}
                    <TouchableOpacity onPress={() => setModalVisible(true)} className="flex-row items-center justify-between bg-white rounded-xl p-4 mb-3 shadow-sm">
                        <View className="flex-row items-center">
                            <MaterialIcons name={'feedback'} size={24} color="#4B5563" style={{ width: 28 }} />
                            <Text className="text-lg text-gray-800 ml-4 font-medium">Feedback</Text>
                        </View>
                        <MaterialIcons name="chevron-right" size={22} color="#9CA3AF" />
                    </TouchableOpacity>
                </View>

                <ReportModal showModal={modalVisibile} closeModal={setModalVisible} action={submit} isReport={false} />
            </ScrollView>
        </SafeAreaView>
    );
};

export default Profile;