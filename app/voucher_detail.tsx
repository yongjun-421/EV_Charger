import React, { useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
    StatusBar
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';

const VoucherDetail = () => {
    const router = useRouter();
    const params = useLocalSearchParams();

    // Parse the voucher object passed from the list page
    const voucher = params.voucher ? JSON.parse(params.voucher) : null;

    const [loading, setLoading] = useState(false);

    if (!voucher) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center">
                <Text>Voucher not found.</Text>
            </SafeAreaView>
        );
    }

    // --- HELPER FUNCTIONS ---

    const formatDate = (dateString) => {
        if (!dateString) return 'No Expiry';
        return new Date(dateString).toLocaleDateString('en-GB', {
            day: 'numeric', month: 'long', year: 'numeric'
        });
    };

    const getDiscountDisplay = () => {
        return voucher.discount_type === 'percentage'
            ? `${parseInt(voucher.discount_value)}%`
            : `RM${parseInt(voucher.discount_value)}`;
    };

    const handleClaim = () => {
        const isPoints = voucher.claim_type === 'By Points';

        Alert.alert(
            "Confirm Claim",
            isPoints
                ? `Redeem this voucher for ${voucher.points_required} points?`
                : "Claim this voucher for free?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Confirm",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            await apiClient.post('/claim-voucher', { voucher_id: voucher.id });

                            Alert.alert("Success", "Voucher added to your wallet!", [
                                {
                                    text: "View Wallet",
                                    onPress: () => router.replace('/voucher') // TODO
                                },
                                {
                                    text: "OK",
                                    onPress: () => router.back()
                                }
                            ]);
                        } catch (error) {
                            const msg = error.response?.data?.message || "Failed to claim voucher.";
                            Alert.alert("Claim Failed", msg);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const renderEligibility = () => {
        // 1. Open to All
         if (!voucher.eligibilities || voucher.eligibilities.length === 0) {
            return (
                <View className="flex-row items-center mt-2">
                    <MaterialIcons name="public" size={18} color="#4CAF50" />
                    <Text className="text-gray-600 ml-2">All users</Text>
                </View>
            );
        }

        // 2. Pre-process rules to remove duplicates (Especially for "Exclusive to you")
        const uniqueRules = [];
        let hasMemberSpecificRule = false;

        voucher.eligibilities.forEach((rule) => {
            if (rule.member_id) {
                // Only add this line once, even if multiple member IDs exist
                if (!hasMemberSpecificRule) {
                    uniqueRules.push("Exclusive to you");
                    hasMemberSpecificRule = true;
                }
            } else if (rule.membership_tier_id) {
                const text = rule.tier?.name
                    ? `${rule.tier.name} Tier Member`
                    : "Specific Tier Members";
                // Avoid duplicates if data is messy
                if (!uniqueRules.includes(text)) uniqueRules.push(text);
            } else if (rule.membership_plan_id) {
                const text = rule.plan?.name
                    ? `Must have ${rule.plan.name} Plan`
                    : "Specific Plan Subscribers";
                if (!uniqueRules.includes(text)) uniqueRules.push(text);
            }
        });

        // 3. Render the consolidated list
        return (
            <View className="mt-2">
                {uniqueRules.map((text, index) => (
                    <View key={index} className="flex-row items-start mb-2">
                        <MaterialIcons
                            name="check-circle-outline"
                            size={18}
                            color="#4CAF50"
                            style={{ marginTop: 2 }}
                        />
                        <Text className="text-gray-600 ml-2 flex-1">
                            {text}
                        </Text>
                    </View>
                ))}
                <Text className="text-xs text-gray-400 mt-1 italic">
                    * You must meet at least one of these conditions.
                </Text>
            </View>
        );
    };

    const renderTerms = () => {
        // 1. Create a list to hold all terms
        const allTerms = [];

        // 2. Add the dynamic validity term if it exists
        if (voucher.valid_days_after_claim) {
            allTerms.push(`Valid for ${voucher.valid_days_after_claim} days after claiming.`);
        }

        // 3. Add the manual terms from the database (split by new lines)
        if (voucher.terms) {
            const manualTerms = voucher.terms.split('\n').filter(t => t.trim() !== '');
            allTerms.push(...manualTerms);
        }

        // 4. If list is empty, show default message
        if (allTerms.length === 0) {
            return <Text className="text-gray-500 italic">No specific terms.</Text>;
        }

        // 5. Render the combined list
        return allTerms.map((term, index) => (
            <View key={index} className="flex-row items-start mb-1">
                <Text className="text-gray-400 mr-2">•</Text>
                <Text className="text-gray-600 flex-1 leading-5">{term}</Text>
            </View>
        ));
    };

    return (
        <SafeAreaView className="flex-1 bg-white">

            <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
                {/* Visual Header */}
                <View className="bg-[#E8F5E9] p-8 items-center justify-center border-b border-green-50">
                    <View className="bg-white p-4 rounded-full shadow-sm mb-4">
                        <MaterialCommunityIcons name="ticket-percent-outline" size={40} color="#4CAF50" />
                    </View>
                    <Text className="text-4xl font-extrabold text-[#2E7D32]">{getDiscountDisplay()}</Text>
                    <Text className="text-green-700 font-medium mt-1 uppercase tracking-wide">Discount</Text>
                </View>

                {/* Main Content */}
                <View className="p-5">

                    {/* Title & Date */}
                    <Text className="text-2xl font-bold text-gray-800 mb-2">{voucher.name}</Text>
                    <View className="mb-3 bg-gray-50 p-3 rounded-lg border border-gray-100">
                        <Text className="text-gray-500 text-sm">
                            Min Spend: <Text className="font-bold text-gray-700">RM{parseInt(voucher.min_spend)}</Text>
                        </Text>
                    </View>
                    <View className="flex-row items-center mb-6">
                        <MaterialIcons name="event" size={16} color="gray" />
                        <Text className="text-gray-500 ml-2 text-sm">Valid until {formatDate(voucher.end_date)}</Text>
                    </View>

                    <View className="h-px bg-gray-100 mb-6" />

                    {/* Eligibility */}
                    <View className="mb-6">
                        <Text className="text-base font-bold text-gray-800 mb-2">Who can claim?</Text>
                        {renderEligibility()}
                    </View>

                    {/* Description */}
                    <View className="mb-6">
                        <Text className="text-base font-bold text-gray-800 mb-2">Description</Text>
                        <Text className="text-gray-600 leading-6">
                            {voucher.description || "No description provided."}
                        </Text>


                    </View>



                    {/* Terms */}
                    <View className="mb-6">
                        <Text className="text-base font-bold text-gray-800 mb-2">Terms & Conditions</Text>
                        {renderTerms()}
                    </View>

                </View>
            </ScrollView>

            {/* Bottom Floating Button */}
            <View className="absolute bottom-0 w-full p-4 bg-white border-t border-gray-100 shadow-lg">
                <TouchableOpacity
                    onPress={handleClaim}
                    disabled={loading}
                    className={`rounded-xl p-4 flex-row justify-center items-center shadow-sm
                        ${voucher.claim_type === 'By Points' ? 'bg-[#4CAF50]' : 'bg-[#4CAF50]'}
                    `}
                >
                    {loading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <>
                            <MaterialIcons
                                name={voucher.claim_type === 'By Points' ? 'bolt' : 'redeem'}
                                size={20}
                                color="white"
                                style={{ marginRight: 8 }}
                            />
                            <Text className="text-white text-lg font-bold">
                                {voucher.claim_type === 'By Points'
                                    ? `Redeem for ${voucher.points_required} Pts`
                                    : 'Claim Voucher'}
                            </Text>
                        </>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

export default VoucherDetail;