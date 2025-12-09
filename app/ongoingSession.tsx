import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Text,
    SafeAreaView,
    TouchableOpacity,
    View,
    ScrollView,
    Image,
    ActivityIndicator,
    Alert
} from 'react-native';
import * as Progress from 'react-native-progress';
import { useRouter, useFocusEffect } from 'expo-router';
import apiClient from '~/api/client';
import ReviewModal from '~/components/Modal/ReviewModal';

const DetailRow = ({ label, value }) => (
    <View className="flex-row justify-between items-center mb-2">
        <Text className="text-gray-500 text-base">{label}</Text>
        <Text className="text-gray-800 font-bold text-base text-right flex-1 ml-4">{value}</Text>
    </View>
);

const OngoingSession = () => {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [session, setSession] = useState(null);
    const [isStopping, setIsStopping] = useState(false);
    const [durationSeconds, setDurationSeconds] = useState(0);

    const [liveData, setLiveData] = useState({
        soc: 0,
        kwh: 0,
        cost: 0,
        timeRemaining: null
    });
    const [discountInfo, setDiscountInfo] = useState({
        tierRate: 0,
        planRate: 0,
        tierName: '',
        planName: ''
    });

    const pollingRef = useRef(null);

    useEffect(() => {
        const fetchDiscounts = async () => {
            try {
                const [tierRes, planRes] = await Promise.all([
                    apiClient.get('/my-tier'),
                    apiClient.get('/my-plan')
                ]);

                const tierData = tierRes.data.data;
                const planData = planRes.data.data;

                setDiscountInfo({
                    tierRate: tierData?.tier?.discount_rate ? parseFloat(tierData.tier.discount_rate) : 0,
                    tierName: tierData?.tier_name || 'Tier',
                    planRate: planData?.extra_discount ? parseFloat(planData.extra_discount) : 0,
                    planName: planData?.plan_name || 'Plan'
                });

                // console.log(discountInfo.planName, discountInfo.tierName);
            } catch (error) {
                console.log("Failed to load membership discounts", error);
            }
        };
        fetchDiscounts();
    }, []);

    const fetchSession = async () => {
        try {
            const response = await apiClient.get('/charging-sessions/active');

            if (!response.data.success || !response.data.data) {
                return;
            }

            const data = response.data.data;
            console.log("Fetched Session Data:", data);
            setSession(data);

            setLiveData({
                soc: parseFloat(data.charging_percentage || 0),
                kwh: parseFloat(data.energy_consumed || 0),
                cost: parseFloat(data.cost || 0),
                timeRemaining: data.estimated_completion_time
            });


            const start = new Date(data.start_time).getTime();
            const now = new Date().getTime();
            const diffInSeconds = Math.floor((now - start) / 1000);
            setDurationSeconds(diffInSeconds >= 0 ? diffInSeconds : 0);

        } catch (error) {
            console.log("Polling Error:", error.message);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchSession();

            pollingRef.current = setInterval(fetchSession, 5000);

            const timerInterval = setInterval(() => {
                setDurationSeconds(prev => prev + 1);
            }, 1000);

            return () => {
                clearInterval(pollingRef.current);
                clearInterval(timerInterval);
            };
        }, [])
    );

    const handleStop = () => {
        Alert.alert(
            "End Charging",
            "Are you sure you want to stop the charging session?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Stop Session",
                    style: "destructive",
                    onPress: async () => {
                        setIsStopping(true);
                        try {
                            // Call OCPP Stop Remote
                            await apiClient.post(`/charging-sessions/stop/${session.id}`, {
                                session_id: session.id
                            });

                            // Navigate to Summary/Payment
                            router.replace({
                                pathname: '/summary',
                                params: { sessionId: session.id }
                            });
                        } catch (error) {
                            const msg = error.response?.data?.message || "Failed to stop session.";
                            Alert.alert("Error", msg);
                            setIsStopping(false);
                        }
                    }
                }
            ]
        );
    };



    const totalDiscountPercent = discountInfo.tierRate + discountInfo.planRate;
    const discountAmount = liveData.cost * (totalDiscountPercent / 100);
    const finalCost = Math.max(0, liveData.cost - discountAmount);

    const getDiscountLabel = () => {
        if (totalDiscountPercent === 0) return "Discount (0%)";

        const parts = [];
        if (discountInfo.tierRate > 0) parts.push(`${discountInfo.tierRate}% ${discountInfo.tierName}`);
        if (discountInfo.planRate > 0) parts.push(`${discountInfo.planRate}% ${discountInfo.planName}`);

        return `Discount (${parts.join(' + ')})`;
    };


    const formatTime = (totalSeconds) => {
        const hrs = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;
        return {
            hrs: hrs > 0 ? hrs.toString().padStart(2, '0') : null,
            mins: mins.toString().padStart(2, '0'),
            secs: secs.toString().padStart(2, '0')
        };
    };
    const { hrs, mins, secs } = formatTime(durationSeconds);

    const getCompletionText = () => {
        if (liveData.soc >= 100) return "Fully Charged";
        if (!liveData.timeRemaining) return "Calculating...";

        const completionDate = new Date(liveData.timeRemaining);
        const now = new Date();
        const diffMs = completionDate - now;
        const diffMins = Math.ceil(diffMs / (1000 * 60));

        if (diffMins <= 0) return "Finishing...";

        const timeString = completionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${timeString} (${diffMins} minutes left)`;
    };


    if (loading) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
                <Text className="mt-4 text-gray-500">Connecting to vehicle...</Text>
            </SafeAreaView>
        );
    }

    if (!session) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-50">
                <Text className="text-gray-500">No active session found.</Text>
                <TouchableOpacity onPress={() => router.replace('/(tabs)')} className="mt-4">
                    <Text className="text-green-600 font-bold">Go Home</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const vehicleName = `${session.vehicle?.model?.brand?.name || ''} ${session.vehicle?.model?.name || 'Unknown Car'}`;
    const vehicleImage = session.vehicle?.model?.image_url || 'https://cdn-icons-png.flaticon.com/512/3202/3202926.png';
    const isFullyCharged = liveData.soc >= 100;

    return (
        <SafeAreaView className='flex-1 bg-gray-50'>
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}>

                <View className="flex-row justify-around items-center mt-6">
                    <Image
                        source={{ uri: vehicleImage }}
                        className="w-32 h-24"
                        resizeMode="contain"
                    />
                    <View className="ml-4 w-[60%]">
                        <Text className="text-lg font-bold text-gray-800">{vehicleName}</Text>
                        <Text className="text-gray-500">{session.vehicle?.license_plate}</Text>
                        <Text className="text-[#4CAF50] font-semibold mt-1">
                            {isFullyCharged ? 'Is Fully Charged' : 'Is Charging Now'}
                        </Text>
                    </View>
                </View>

                <View className="items-center justify-center my-8">
                    <Progress.Circle
                        size={200}
                        progress={liveData.soc / 100}
                        thickness={16}
                        color={isFullyCharged ? '#81C784' : '#81C784'} //TODO
                        unfilledColor="#E0E0E0"
                        borderWidth={0}
                        strokeCap='round'
                    />
                    <View className="absolute items-center">
                        <View className="flex-row items-baseline">
                            <Text className="text-5xl font-bold text-[#4CAF50]">{Math.floor(liveData.soc)}</Text>
                            <Text className="text-4xl font-bold text-[#4CAF50]">%</Text>
                        </View>
                        <Text className="text-[#4CAF50] text-xl font-bold mt-1">{liveData.kwh.toFixed(2)} kWh</Text>
                        <Text className="text-[#4CAF50] text-xs">consumed</Text>
                    </View>
                </View>

                {/* Timer Card */}
                <View className="bg-white rounded-xl shadow-lg p-5 mb-4 items-center">
                    <Text className="text-gray-800 font-semibold mb-2 text-base">Charging Time</Text>
                    <View className="flex-row items-baseline">
                        {hrs > 0 && (
                            <>
                                <Text className="text-4xl font-bold text-[#4CAF50]">{hrs}</Text>
                                <Text className="text-lg text-[#4CAF50] mx-2">hours</Text>
                            </>
                        )}
                        <Text className="text-4xl font-bold text-[#4CAF50]">{mins}</Text>
                        <Text className="text-lg text-[#4CAF50] mx-2">minutes</Text>
                        <Text className="text-4xl font-bold text-[#4CAF50]">{secs}</Text>
                        <Text className="text-lg text-[#4CAF50] mx-2">seconds</Text>
                    </View>

                    <View className="flex-row items-center bg-gray-50 px-3 py-1 rounded-full my-2">
                        <Text className="text-gray-500 text-sm mx-2">
                            {isFullyCharged ? 'Charging Complete' : `Estimated End: ${getCompletionText()}`}
                        </Text>
                    </View>
                </View>

                <View className="bg-white rounded-xl shadow-lg p-5">
                    <Text className="text-gray-800 font-semibold mb-3">Charging Detail</Text>
                    <DetailRow label="Location" value={session.charger?.station?.name} />
                    <DetailRow label="Power Output" value={`${session.charger?.power_output} kW max`} />
                    <DetailRow label="Charging Fee" value={`MYR ${session.charger?.fee} / kWh`} />
                    <DetailRow
                        label="Payment Method"
                        value={session.payment_method === 'card' ? 'Bank Card' : 'Wallet'}
                    />
                </View>

                {/* Cost Section */}
                <View className="mt-8 px-2">
                    <Text className="text-gray-800 font-bold mb-4 text-lg">Fees & Discounts</Text>

                    <View className="flex-row justify-between mb-2">
                        <Text className="text-gray-500">Current Fee</Text>
                        <Text className="text-gray-800 font-bold">RM {liveData.cost.toFixed(2)}</Text>
                    </View>

                    <View className="flex-row justify-between mb-2">
                        <Text className="text-gray-500 text-xs mt-1 max-w-[70%]">
                            {getDiscountLabel()}
                        </Text>
                        <Text className={`font-bold ${discountAmount > 0 ? 'text-green-600' : 'text-gray-800'}`}>
                            {discountAmount > 0 ? `- RM ${discountAmount.toFixed(2)}` : 'RM 0.00'}
                        </Text>
                    </View>

                    <View className="h-px bg-gray-200 my-3" />

                    <View className="flex-row justify-between items-center">
                        <Text className="text-gray-900 font-bold text-lg">Total Est.</Text>
                        <Text className="text-gray-900 font-extrabold text-2xl">RM {finalCost.toFixed(2)}</Text>
                    </View>
                </View>

            </ScrollView>

            {/* Footer Button */}
            <View className="absolute bottom-0 w-full p-4 bg-gray-50 border-t border-gray-200">
                <TouchableOpacity
                    className={`rounded-xl p-4 shadow-lg flex-row justify-center items-center ${isStopping ? 'bg-red-300' : 'bg-red-500'}`}
                    onPress={handleStop}
                    disabled={isStopping}
                >
                    {isStopping ? (
                        <>
                            <ActivityIndicator color="white" size="small" style={{ marginRight: 8 }} />
                            <Text className="text-white text-center font-bold text-lg">Stopping...</Text>
                        </>
                    ) : (
                        <Text className="text-white text-center font-bold text-lg">End Charging</Text>
                    )}
                </TouchableOpacity>
            </View>

            {/* <ReviewModal showModal={modalVisibile} closeModal={closeModal} stationId={session.charger?.station_id}/> */}
        </SafeAreaView>
    );
};

export default OngoingSession;