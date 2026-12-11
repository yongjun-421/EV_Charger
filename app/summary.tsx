import React, { useCallback, useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Modal,
    FlatList,
    Alert
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';

const PaymentSummary = () => {
    const router = useRouter();
    const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

    const [loading, setLoading] = useState(true);
    const [waitingForCharger, setWaitingForCharger] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [processing, setProcessing] = useState(false);

    const [session, setSession] = useState(null);
    const [vouchers, setVouchers] = useState([]);

    const [memberDiscounts, setMemberDiscounts] = useState({
        tierRate: 0,
        planRate: 0,
        tierName: '',
        planName: '',
        pointRate: 1.0
    });

    const [selectedVoucher, setSelectedVoucher] = useState(null);
    const [showVoucherModal, setShowVoucherModal] = useState(false);
    useFocusEffect(useCallback(() => {
        const controller = new AbortController();
        const options = { signal: controller.signal };
        let pollTimer: ReturnType<typeof setTimeout> | undefined;
        const deadline = Date.now() + 45_000;

        setLoading(true);
        setWaitingForCharger(false);
        setLoadError('');
        setSession(null);

        const loadData = async () => {
            try {
                if (!sessionId || !/^\d+$/.test(sessionId)) {
                    throw new Error('No charging session was selected.');
                }
                const { data: record } = await apiClient.get(`/sessions/${sessionId}`, options);
                if (controller.signal.aborted) return;
                if (record.status !== 'completed') {
                    setWaitingForCharger(true);
                    if (Date.now() < deadline) {
                        pollTimer = setTimeout(loadData, 2500);
                    } else {
                        setLoadError('The charger has yet to confirm the session ended.');
                        setLoading(false);
                    }
                    return;
                }
                if (record.cost == null) {
                    setLoadError('The final charging cost is unavailable.');
                    setLoading(false);
                    return;
                }
                if (record.can_pay === false && record.payment_status !== 'paid') {
                    setLoadError('Payment is unavailable for this session.');
                    setLoading(false);
                    return;
                }

                setWaitingForCharger(false);
                const [voucherRes, tierRes, planRes] = await Promise.all([
                    apiClient.get('/my-active-vouchers', options),
                    apiClient.get('/my-tier', options),
                    apiClient.get('/my-plan', options)
                ]);
                if (controller.signal.aborted) return;

                setSession(record);
                setVouchers(voucherRes.data.data);

                const tierData = tierRes.data.data;
                const planData = planRes.data.data;

                setMemberDiscounts({
                    tierRate: tierData?.tier?.discount_rate ? parseFloat(tierData.tier.discount_rate) : 0,
                    tierName: tierData?.tier_name || '',
                    planRate: planData?.extra_discount ? parseFloat(planData.extra_discount) : 0,
                    planName: planData?.plan_name || '',
                    pointRate: planData?.point_rate ? parseFloat(planData.point_rate) : 1.0
                });
                setLoading(false);
            } catch (error) {
                if (controller.signal.aborted) return;
                console.error("Summary Load Error", error);
                setLoadError('Could not load the charging summary.');
                setLoading(false);
            }
        };
        loadData();
        return () => {
            controller.abort();
            clearTimeout(pollTimer);
        };
    }, [sessionId, loadAttempt]));

    const grossCost = session ? parseFloat(session.cost || 0) : 0;

    const totalMemberRate = memberDiscounts.tierRate + memberDiscounts.planRate;
    const memberDiscountAmount = grossCost * (totalMemberRate / 100);

    const calculateVoucherDiscount = () => {
        if (!selectedVoucher) return 0;

        let amount = 0;
        const val = parseFloat(selectedVoucher.claimed_discount_value);

        if (selectedVoucher.claimed_discount_type === 'percentage') {
            amount = grossCost * (val / 100);
            if (selectedVoucher.claimed_discount_cap) {
                amount = Math.min(amount, parseFloat(selectedVoucher.claimed_discount_cap));
            }
        } else {
            amount = val;
        }
        return amount;
    };

    const voucherDiscountAmount = calculateVoucherDiscount();

    const totalDiscount = Math.min(memberDiscountAmount + voucherDiscountAmount, grossCost);
    const netPayable = grossCost - totalDiscount;
    const pointToEarn = Math.floor(netPayable * memberDiscounts.pointRate);


    const handleConfirmPayment = async () => {
        if (processing || !session || session.payment_status === 'paid') return;
        setProcessing(true);
        try {
            const response = await apiClient.post('/charging-sessions/finalize', {
                session_id: sessionId,
                voucher_claim_id: selectedVoucher?.id || null
            });

            const result = response.data.data;
            setSession(current => current ? { ...current, payment_status: 'paid', net_cost: result.net_amount } : current);

            Alert.alert(
                "Payment Successful",
                `You have successfully paid RM ${parseFloat(result.net_amount).toFixed(2)}. `,
               
                [{ text: "OK" }]
            );

        } catch (error) {
            console.error("Finalize Error", error);
            const msg = error.response?.data?.message || "Payment failed. Please try again.";
            console.error("Payment Error:", msg);
            Alert.alert("Error", msg);
        } finally {
            setProcessing(false);
        }
    };

    const renderVoucherModal = () => (
        <Modal visible={showVoucherModal} animationType="slide" transparent={true}>
            <View className="flex-1 bg-black/50 justify-end">
                <View className="bg-white rounded-t-3xl h-[60%] p-5">
                    <View className="flex-row justify-between items-center mb-4">
                        <Text className="text-xl font-bold text-gray-800">Apply Voucher</Text>
                        <TouchableOpacity onPress={() => setShowVoucherModal(false)}>
                            <MaterialIcons name="close" size={24} color="gray" />
                        </TouchableOpacity>
                    </View>

                    <FlatList
                        data={vouchers}
                        keyExtractor={item => item.id.toString()}
                        contentContainerStyle={{ paddingBottom: 20 }}
                        ListEmptyComponent={
                            <View className="items-center mt-10">
                                <MaterialCommunityIcons name="ticket-outline" size={48} color="#ddd" />
                                <Text className="text-gray-400 mt-2">No active vouchers available.</Text>
                            </View>
                        }
                        renderItem={({ item }) => {
                            const minSpend = parseFloat(item.claimed_min_spend || 0);
                            const isEligible = grossCost >= minSpend;

                            return (
                                <TouchableOpacity
                                    disabled={!isEligible}
                                    onPress={() => {
                                        setSelectedVoucher(item);
                                        setShowVoucherModal(false);
                                    }}
                                    className={`p-4 mb-3 rounded-xl border flex-row justify-between items-center
                                        ${!isEligible ? 'bg-gray-50 border-gray-200 opacity-50' : 'bg-white border-gray-200'}
                                        ${selectedVoucher?.id === item.id ? 'border-green-500 bg-green-50' : ''}
                                    `}
                                >
                                    <View>
                                        <Text className="font-bold text-gray-800">{item.claimed_voucher_name}</Text>
                                        {minSpend > 0 && (
                                            <Text className="text-xs text-gray-500">Min spend: RM{minSpend}</Text>
                                        )}
                                        {!isEligible && (
                                            <Text className="text-xs text-red-500 font-bold mt-1">Spend requirement not met</Text>
                                        )}
                                    </View>
                                    {selectedVoucher?.id === item.id && (
                                        <MaterialIcons name="check-circle" size={24} color="#4CAF50" />
                                    )}
                                </TouchableOpacity>
                            );
                        }}
                    />

                    {selectedVoucher && (
                        <TouchableOpacity
                            onPress={() => {
                                setSelectedVoucher(null);
                                setShowVoucherModal(false);
                            }}
                            className="p-3 bg-red-50 rounded-xl items-center mt-2 border border-red-100"
                        >
                            <Text className="text-red-600 font-bold">Remove Applied Voucher</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </Modal>
    );

    if (loading) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
                {waitingForCharger && (
                    <Text className="mt-3 text-gray-600">Waiting for the charger to confirm the session ended…</Text>
                )}
            </SafeAreaView>
        );
    }
    if (loadError || !session) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-50 px-6">
                <Text className="text-center text-gray-700">{loadError || 'The charging summary is unavailable.'}</Text>
                <TouchableOpacity className="mt-4 p-3" onPress={() => setLoadAttempt(attempt => attempt + 1)}>
                    <Text className="font-bold text-green-700">Check again</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const startTime = new Date(session.start_time);
    const endTime = new Date(session.end_time);
    const durationMins = Math.floor((endTime.getTime() - startTime.getTime()) / 60000);

    return (
        <SafeAreaView className="flex-1 bg-gray-50">
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
                <View className="items-center mb-6 mt-4">
                    <View className="w-16 h-16 bg-green-100 rounded-full items-center justify-center mb-3 border-4 border-white shadow-sm">
                        <MaterialIcons name="check" size={32} color="#4CAF50" />
                    </View>
                    <Text className="text-2xl font-bold text-gray-800">Charging Complete</Text>
                    <Text className="text-gray-500">Session ID: #{session.id}</Text>
                </View>

                <View className="bg-white rounded-2xl p-5 shadow-sm mb-4 border border-gray-100">
                    <Text className="text-gray-800 font-bold mb-4 text-base">Usage Details</Text>

                    <View className="flex-row justify-between mb-3">
                        <Text className="text-gray-500">Energy Delivered</Text>
                        <Text className="font-bold text-gray-800">{session.energy_consumed} kWh</Text>
                    </View>
                    <View className="flex-row justify-between mb-3">
                        <Text className="text-gray-500">Duration</Text>
                        <Text className="font-bold text-gray-800">{durationMins} mins</Text>
                    </View>
                    <View className="flex-row justify-between">
                        <Text className="text-gray-500">Rate</Text>
                        <Text className="font-bold text-gray-800">RM {session.charger?.fee}/kWh</Text>
                    </View>

                    <View className="h-px bg-gray-100 my-4" />

                    <View className="flex-row justify-between items-center">
                        <Text className="text-gray-800 font-semibold">Subtotal</Text>
                        <Text className="text-gray-800 font-bold text-lg">RM {grossCost.toFixed(2)}</Text>
                    </View>
                </View>

                <View className="bg-[#FFF8E1] rounded-xl p-4 flex-row justify-between items-center border border-[#FFE082]">
                    <View className="flex-row items-center">
                        <MaterialIcons name="bolt" size={24} color="#FFC107" />
                        <View className="ml-3">
                            <Text className=" font-bold">Points to Earn</Text>
                            <Text className=" text-xs">
                                Rate: {memberDiscounts.pointRate}x ({memberDiscounts.planName || 'Basic'})
                            </Text>
                        </View>
                    </View>
                    <Text className=" font-bold text-[#FF6F00]">+{pointToEarn}</Text>
                </View>

                <Text className="text-gray-500 mb-2 ml-1 text-xs uppercase font-bold mt-2">Discounts & Vouchers</Text>

                {totalMemberRate > 0 && (
                    <View className="bg-blue-50 rounded-xl p-4 mb-3 border border-blue-100 flex-row justify-between items-center">
                        <View className="flex-row items-center">
                            <MaterialCommunityIcons name="crown" size={20} color="#1976D2" />
                            <View className="ml-3">
                                <Text className="font-bold text-blue-900">Membership Savings</Text>
                                <Text className="text-xs text-blue-700">
                                    {memberDiscounts.tierRate > 0 ? `${memberDiscounts.tierName} (${memberDiscounts.tierRate}%) ` : ''}
                                    {memberDiscounts.planRate > 0 ? `+ ${memberDiscounts.planName} (${memberDiscounts.planRate}%)` : ''}
                                </Text>
                            </View>
                        </View>
                        <Text className="font-bold text-blue-900">- RM {memberDiscountAmount.toFixed(2)}</Text>
                    </View>
                )}

                <TouchableOpacity
                    onPress={() => setShowVoucherModal(true)}
                    className={`bg-white rounded-xl p-4 shadow-sm flex-row justify-between items-center mb-6 border
                        ${selectedVoucher ? 'border-green-500 bg-green-50' : 'border-gray-200'}`}
                >
                    <View className="flex-row items-center">
                        <MaterialCommunityIcons
                            name="ticket-percent"
                            size={24}
                            color={selectedVoucher ? "#4CAF50" : "#9CA3AF"}
                        />
                        <View className="ml-3">
                            <Text className={`font-bold ${selectedVoucher ? 'text-green-800' : 'text-gray-600'}`}>
                                {selectedVoucher ? selectedVoucher.claimed_voucher_name : "Apply Voucher"}
                            </Text>
                            {selectedVoucher && (
                                <Text className="text-xs text-green-600">Voucher Applied</Text>
                            )}
                        </View>
                    </View>

                    {selectedVoucher ? (
                        <Text className="font-bold text-green-700">- RM {voucherDiscountAmount.toFixed(2)}</Text>
                    ) : (
                        <MaterialIcons name="chevron-right" size={24} color="gray" />
                    )}
                </TouchableOpacity>
                <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-6">
                    <View className="flex-row justify-between mb-2">
                        <Text className="text-gray-500">Gross Amount</Text>
                        <Text className="text-gray-500">RM {grossCost.toFixed(2)}</Text>
                    </View>

                    {totalDiscount > 0 && (
                        <View className="flex-row justify-between mb-4">
                            <Text className="text-green-600">Total Savings</Text>
                            <Text className="text-green-600 font-bold">- RM {totalDiscount.toFixed(2)}</Text>
                        </View>
                    )}

                    <View className="h-px bg-gray-200 mb-4" />

                    <View className="flex-row justify-between items-center">
                        <Text className="text-xl font-bold text-gray-800">{session.payment_status === 'paid' ? 'Paid' : 'Net Payable'}</Text>
                        <Text className="text-3xl font-extrabold text-[#4CAF50]">
                            RM {(session.payment_status === 'paid' ? Number(session.net_cost ?? session.cost) : netPayable).toFixed(2)}
                        </Text>
                    </View>
                </View>
                <View className="flex-row items-center justify-center mb-6">
                    <MaterialIcons
                        name={session.payment_method === 'card' ? 'credit-card' : 'account-balance-wallet'}
                        size={16}
                        color="gray"
                    />
                    <Text className="text-gray-400 text-xs ml-2">
                        Payment via {(session.payment_method === 'card')
                            ? 'Bank Card'
                            : 'Wallet'}
                    </Text>
                </View>

            </ScrollView>

            <View className="absolute bottom-0 w-full p-4 bg-white border-t border-gray-100 shadow-lg">
                <TouchableOpacity
                    onPress={session.payment_status === 'paid' ? () => router.replace('/(tabs)') : handleConfirmPayment}
                    disabled={processing}
                    className={`rounded-xl p-4 shadow-sm items-center ${processing ? 'bg-green-300' : 'bg-[#4CAF50]'}`}
                >
                    {processing ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-bold text-lg">{session.payment_status === 'paid' ? 'Back to Home' : 'Confirm payment'}</Text>
                    )}
                </TouchableOpacity>
            </View>
            {renderVoucherModal()}
        </SafeAreaView>
    );
};

export default PaymentSummary;
