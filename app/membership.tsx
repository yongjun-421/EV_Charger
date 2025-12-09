import { use, useEffect, useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import apiClient from '~/api/client';
import { MaterialIcons } from '@expo/vector-icons';


const processPlanMetrics = (plan, baseMonthlyPrice) => {
    // Convert duration to months for calculation
    let months = 1;
    if (plan.duration_unit === 'year') months = 12;
    else if (plan.duration_unit === 'month') months = plan.duration_value;
    else if (plan.duration_unit === 'day') months = plan.duration_value / 30;

    const monthlyPrice = plan.price / months;

    // Calculate savings percentage vs base plan (assuming first plan is base)
    let savePercentage = null;
    if (baseMonthlyPrice && monthlyPrice < baseMonthlyPrice) {
        savePercentage = Math.round(((baseMonthlyPrice - monthlyPrice) / baseMonthlyPrice) * 100);
    }

    return {
        monthlyPrice: monthlyPrice.toFixed(2),
        savePercentage: savePercentage,
        displayDuration: plan.name // Or use `${plan.duration_value} ${plan.duration_unit}`
    };
};

const PlanCard = ({ plan, metrics, isSelected, onPress }) => {
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.7}
            className={`w-[48%] bg-white rounded-2xl p-4 items-center justify-center aspect-square shadow-md border-2 my-4
                ${isSelected ? 'border-[#4CAF50]' : 'border-transparent'}`}
        >

            {metrics.savePercentage > 0 && (
                <View className="absolute -top-3 bg-red-500 rounded-full px-4 py-1.5 shadow-sm">
                    <Text className="text-white text-xs font-bold">SAVE {metrics.savePercentage}%</Text>
                </View>
            )}

            <Text className="text-xl font-bold text-gray-800 text-center mb-1">
                {metrics.displayDuration}
            </Text>

            <Text className="text-lg text-gray-700 font-semibold">
                MYR {parseFloat(plan.price)}
            </Text>

            {/* Show monthly breakdown if duration > 1 month */}
            {plan.duration_in_days > 31 && (
                <Text className="text-xs text-gray-400 mt-1 text-center">
                    MYR {metrics.monthlyPrice}/month
                </Text>
            )}
        </TouchableOpacity>
    );
};


const MembershipPlan = () => {
    const router = useRouter();
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [selectedPlanId, setSelectedPlanId] = useState(null);


    useEffect(() => {
        const fetchPlans = async () => {
            try {
                const response = await apiClient.get('/membership-plans');
                const data = response.data.data;
                setPlans(data);

                // Select the first plan by default
                if (data.length > 0) {
                    setSelectedPlanId(data[0].id);
                }
            } catch (error) {
                console.error("Fetch plans error", error);
                Alert.alert("Error", "Could not load membership plans.");
            } finally {
                setLoading(false);
            }
        };

        fetchPlans();
    }, []);


    const handleProceed = async () => {
        if (!selectedPlanId) return;

        // Find the selected plan object for alert details
        const plan = plans.find(p => p.id === selectedPlanId);

        Alert.alert(
            "Confirm Subscription",
            `Subscribe to ${plan.name} for MYR ${plan.price}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Confirm",
                    onPress: async () => {
                        setSubmitting(true);
                        try {
                            // Call the Subscribe Endpoint
                            await apiClient.post('/subscribe', {
                                membership_plan_id: selectedPlanId
                            });

                            Alert.alert("Success", "Membership activated successfully!", [
                                { text: "OK", onPress: () => router.back() }
                            ]);
                        } catch (error) {
                            console.error(error);
                            const msg = error.response?.data?.message || "Subscription failed.";
                            Alert.alert("Error", msg);
                        } finally {
                            setSubmitting(false);
                        }
                    }
                }
            ]
        );
    };

    // 1. Determine Base Price for comparisons (Assuming the first plan is the monthly/base plan)
    const baseMonthlyPrice = plans.length > 0 ? plans[0].price : 0;

    // 2. Get currently selected plan details for the Benefits section
    const selectedPlan = plans.find(p => p.id === selectedPlanId);

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center bg-gray-50">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-100">
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}>
                {/* Plans Grid */}
                <View className="flex-row flex-wrap justify-between">
                    {plans.map((plan) => (
                        <PlanCard
                            key={plan.id}
                            plan={plan}
                            metrics={processPlanMetrics(plan, baseMonthlyPrice)}
                            isSelected={selectedPlanId === plan.id}
                            onPress={() => setSelectedPlanId(plan.id)}
                        />
                    ))}
                </View>

                {selectedPlan && (
                    <View className=" bg-white p-5 rounded-2xl shadow-lg">
                        <Text className="text-xl font-bold text-gray-800 mb-4">
                            {selectedPlan.name} Benefits
                        </Text>

                        {/* Benefit 1: Point Rate (from DB column) */}
                        <View className="flex-row items-center mb-3">
                            <MaterialIcons name="bolt" size={24} color="#FF9800" />
                            <Text className="text-base text-gray-700 ml-3">
                                {parseFloat(selectedPlan.point_rate)}x Reward Points
                            </Text>
                        </View>

                        {/* Benefit 2: Extra Discount (from DB column) */}
                        <View className="flex-row items-center mb-3">
                            <MaterialIcons name="tag" size={24} color="#F44336" />
                            <Text className="text-base text-gray-700 ml-3">
                                {parseFloat(selectedPlan.extra_discount)}% Extra Discount
                            </Text>
                        </View>

                        {/* Benefit 3: Custom Benefits from 'plan_benefits' table */}
                        {selectedPlan.benefits && selectedPlan.benefits.map((item, index) => (
                            <View key={index} className="flex-row items-center mb-3">
                                <MaterialIcons name="check-circle-outline" size={24} color="#4CAF50" />
                                <Text className="text-base text-gray-700 ml-3">{item.benefit}</Text>
                            </View>
                        ))}
                    </View>
                )}
            </ScrollView>

            {/* Sticky Bottom Button */}
            <View className="absolute bottom-0 w-full p-4 bg-white border-t border-gray-100 shadow-lg">
                <TouchableOpacity
                    className={`rounded-xl p-4 shadow-lg items-center ${submitting ? 'bg-green-400' : 'bg-green-600'}`}
                    onPress={handleProceed}
                    disabled={submitting}
                >
                    {submitting ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-bold text-lg">
                            Pay MYR {selectedPlan ? parseFloat(selectedPlan.price) : '0.00'}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>

    );

}

export default MembershipPlan;