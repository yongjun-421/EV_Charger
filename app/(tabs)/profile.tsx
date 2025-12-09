import React, { use } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView, ScrollView, Text, View, TouchableOpacity, FlatList, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import apiClient from '~/api/client';
import ReportModal from '~/components/Modal/ReportModal';

const profileMenus = [
    { id: '1', name: 'My Vehicles (IMAGE URI)', icon: 'directions-car', path: '/myvehicles' },
    // {
    //     id: '2',
    //     name: 'My Favorites',
    //     icon: 'favorite',
    //     path: '/favorites'
    // },
    { id: '2', name: 'Add Vehicle (Image URI)', icon: 'favorite', path: '/addvehicle' },
    { id: '3', name: 'Notification', icon: 'notifications', path: '/notification/notificationList' },
    { id: '4', name: 'Help and Support', icon: 'help', path: '/faq' },
    { id: '5', name: 'Login', icon: 'help', path: '/login' },
    { id: '6', name: 'Membership Plan (UI)', icon: 'help', path: '/membership' },
    { id: '7', name: 'Tier (UI)', icon: 'help', path: '/tier' },
    { id: '8', name: 'Register (Pending API)', icon: 'help', path: '/register' },
    { id: '9', name: 'Point History(UI)', icon: 'help', path: '/point_history' },
    { id: '10', name: 'VoucherCenter', icon: 'help', path: '/voucher_center' },
    { id: '11', name: 'VC Detail', icon: 'help', path: '/voucher_detail' },
    { id: '12', name: 'my vc ', icon: 'help', path: '/voucher' },
    { id: '13', name: 'Activate', icon: 'help', path: '/activate' },
    { id: '14', name: 'ongoing', icon: 'help', path: '/ongoingSession' },
    { id: '15', name: ' Wallet', icon: 'help', path: '/wallet' },
    { id: '165', name: ' Summary', icon: 'help', path: '/summary' },
];

const user = {
    name: 'Jane Doe',
    points: 59865, // Current points for the user
    membershipActive: true,
    membershipEndDate: '2025-09-01', // ISO format date
};

const tiers = [
    {
        id: '1',
        name: 'Bronze',
        start_pt: 0,
        end_pt: 999,
        pt_rate: 1.5,
        disc_rate: 1,
        benefits: ['1.5x Boosting', '1% Discount'],
        isCurrent: true,
        gradient: '#BAE491'
    },
    {
        id: '2',
        name: 'Silver',
        start_pt: 1000,
        end_pt: 1999,
        pt_rate: 1.5,
        disc_rate: 1,
        benefits: ['2x Boosting', '2% Discount'],
        isCurrent: false,
        gradient: '#83C971'
    },
    {
        id: '3',
        name: 'Gold',
        start_pt: 1000,
        end_pt: 999999999999999,
        pt_rate: 1.5,
        disc_rate: 1,
        benefits: ['3x Boosting', '3% Discount'],
        isCurrent: false,
        gradient: '#4CAF50'
    },
];

const TierCard = ({ tier, nextTier, userPoints, cardWidth, gradient }) => {
    // Determine if this card represents the user's current tier
    const isCurrentTier = userPoints >= tier.start_pt && userPoints <= tier.end_pt;

    // Calculate progress within this tier, only if it's the current one
    let progressPercentage = 0;
    if (isCurrentTier) {
        const tierPointSpan = tier.end_pt - tier.start_pt;
        const userProgressInTier = userPoints - tier.start_pt;
        progressPercentage = (userProgressInTier / tierPointSpan) * 100;
    } else if (userPoints > tier.end_pt) {
        // If user has surpassed this tier, show it as 100% complete
        progressPercentage = 100;
    }

    // Calculate points needed for the next tier
    const pointsToGoText = () => {
        if (!isCurrentTier) return `Requires ${tier.start_pt} bolts`;
        if (nextTier) {
            return `${nextTier.start_pt - userPoints} Bolts to ${nextTier.name}`;
        }
        return "You've reached the top tier!";
    };

    return (
        // The width of the card is passed as a prop to enable snapping
        <View className='rounded-xl shadow-xl border border-gray-300 overflow-hidden'>
            <LinearGradient colors={['#F5F5F5', gradient ? gradient : '#F5F5F5']}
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
                        </View>
                        {/* Only show the bolt icon on the current tier's progress bar */}
                        {isCurrentTier && (
                            <View className="absolute" style={{ left: `${Math.min(Math.max(0, progressPercentage - 6), 92)}%`, top: -14 }}>
                                <MaterialIcons name="bolt" size={32} color="#facc15" />
                            </View>
                        )}
                    </View>

                    {/* Benefits Pills */}
                    <View className="flex-row mt-6">
                        {tier.benefits.map((benefit, index) => (
                            <View key={index} className="bg-[#4CAF50] rounded-full px-3 py-1 mr-2">
                                <Text className="text-white text-xs font-semibold">{benefit}</Text>
                            </View>
                        ))}
                    </View>
                    <TouchableOpacity className="absolute bottom-4 right-4">
                        <Text className="text-gray-700 font-light">
                            View My Benefits <MaterialIcons name="chevron-right" size={12} />
                        </Text>
                    </TouchableOpacity>
                </View>
            </LinearGradient>
        </View>
    );
};

const calculateDaysLeft = (endDate) => {
    if (!endDate) return 0;
    const end = new Date(endDate);
    const now = new Date();
    const diffTime = end.getTime() - now.getTime();
    if (diffTime < 0) return 0; // Expired
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
};
const PADDING = 12;
const { width: screenWidth } = Dimensions.get('window');
const cardWidth = screenWidth - PADDING * 3;
const ITEM_FULL_WIDTH = cardWidth + PADDING;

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
    const [points, setPoints] = useState([0]);
    const handleNavigation = (path) => {
        router.push(path);
    };
    const daysLeft = calculateDaysLeft(user.membershipEndDate);
    const isMembershipActive = user.membershipActive && daysLeft > 0;
    const currentUserTierIndex = tiers.findIndex(
        (tier) => user.points >= tier.start_pt && user.points <= tier.end_pt
    );
    // Use Math.max to prevent an index of -1 if no tier is found, defaulting to the first card.
    const initialIndex = Math.max(0, currentUserTierIndex);

    // --- NEW: Implement getItemLayout for performance and reliable scrolling ---
    const getItemLayout = (data, index) => ({
        length: ITEM_FULL_WIDTH,
        offset: ITEM_FULL_WIDTH * index,
        index,
    });
    const [modalVisibile, setModalVisible] = useState(false);
    const submit = (data) => {
        submitFeedback(data.selectedOption, data.description);
        setModalVisible(false);
    }

    const submitFeedback = (reason, description) => {
        const feedbackData = {
            member_id: 1,
            reason: reason,
            description: description
        };
        console.log("Feedback:", feedbackData);
        apiClient.post('/feedbacks', feedbackData)
            .then((response) => {
                console.log("Report submitted successfully:", response.data);
            })
            .catch((error) => {
                if (error.response) {
                    console.error("Failed to submit report. Server responded with:", error.response.data);
                } else {
                    console.error("Failed to submit report:", error.message);
                }
            });
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-100">
            <ScrollView showsVerticalScrollIndicator={false}
                nestedScrollEnabled={true}
                contentContainerStyle={{ paddingBottom: 50 }}>
                <View className="px-4 ">
                    <View className="flex-row justify-between items-center">
                        <View className='flex-row justify-start items-baseline'>
                            <View>
                                <Text className="text-xl font-bold text-gray-800">Membership</Text>
                                {isMembershipActive && (
                                    <Text className="text-gray-500">{daysLeft} Days Left</Text>
                                )}
                            </View>
                            <View className="flex-row items-center">
                                <View className={`rounded-full px-3 py-1 mx-4 ${isMembershipActive ? 'bg-[#4CAF50]' : 'bg-gray-400'}`}>
                                    <Text className="text-white text-xs font-bold">
                                        {isMembershipActive ? 'ACTIVATED' : 'INACTIVE'}
                                    </Text>
                                </View>
                            </View>
                        </View>
                        <TouchableOpacity className='justify-items-end' onPress={() => router.push('membership')}>
                            <Text className="text-green-600 font-normal ">Renew Now</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Horizontally Scrollable Tiers */}
                <FlatList
                    horizontal
                    data={tiers}
                    keyExtractor={item => item.id}
                    initialScrollIndex={initialIndex} // Start at the calculated index
                    getItemLayout={getItemLayout}
                    // --- Props for snapping effect ---
                    pagingEnabled // This is the key prop for snapping
                    snapToAlignment="start"
                    decelerationRate="fast"
                    snapToInterval={cardWidth + PADDING} // Snap to width of card + margin
                    // --- Styling ---
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: PADDING, paddingVertical: 16 }}
                    renderItem={({ item, index }) => (
                        <View style={{ marginRight: PADDING }}>
                            <TierCard
                                tier={item}
                                nextTier={tiers[index + 1]} // Pass the next tier's data
                                userPoints={user.points}
                                cardWidth={cardWidth}
                                gradient={item.gradient}
                            />
                        </View>
                    )}
                />

                <View className="px-4 mt-2">
                    <Text className="text-xl font-bold text-gray-800 mb-3">My Account</Text>
                    <View className="bg-[#D8EBCC] rounded-2xl p-4 flex-row justify-around items-center">
                        <AccountStat iconName="account-balance-wallet" value="88.88" label="Wallet (MYR)" />
                        <View className="w-px h-16 bg-[#4CAF50]" />
                        <AccountStat iconName="bolt" value={points ?? 0} label="Bolts" onPress={() => router.push('../point_history')} />
                        <View className="w-px h-16 bg-[#4CAF50]" />
                        <AccountStat iconName="redeem" value="286" label="Vouchers" onPress={() => router.push('../voucher')} />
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