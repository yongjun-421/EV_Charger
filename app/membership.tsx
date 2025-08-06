import React, { useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    StatusBar
} from 'react-native';


const membershipPlans = [
    {
        id: '1',
        duration: '30 Days',
        price: 50,
        monthlyPrice: null,
        savePercentage: null,
    },
    {
        id: '2',
        duration: '3 Months',
        price: 100,
        monthlyPrice: '33.33',
        savePercentage: 33,
    },
    {
        id: '3',
        duration: '6 Months',
        price: 200,
        monthlyPrice: '33.33',
        savePercentage: 33,
    },
    {
        id: '4',
        duration: '12 Months',
        price: 400,
        monthlyPrice: '33.33',
        savePercentage: 33,
    },
];

const benefits = [
    '1.2x Reward Points',
    '1% Extra Discount',
    'Exclusive Voucher',
];


const PlanCard = ({ plan, isSelected, onPress }) => {
    return (
        <TouchableOpacity
            onPress={onPress}
            className={`w-[48%] bg-white rounded-2xl p-4 items-center justify-center aspect-square shadow-md border-2 my-4
                ${isSelected ? 'border-[#4CAF50]' : 'border-transparent'}`}
        >
            {/* "Save" pill - only rendered if savePercentage exists */}
            {plan.savePercentage && (
                <View className="absolute -top-3 bg-red-500 rounded-full px-4 py-1.5 shadow-lg">
                    <Text className="text-white text-xs font-bold">Save {plan.savePercentage}%</Text>
                </View>
            )}

            <Text className="text-2xl font-bold text-gray-800">{plan.duration}</Text>
            <Text className="text-xl text-gray-700 mt-2">MYR {plan.price}</Text>

            {plan.monthlyPrice && (
                <Text className="text-xs text-gray-400 mt-1">MYR{plan.monthlyPrice}/Month</Text>
            )}
        </TouchableOpacity>
    );
};

const MembershipPlan = () => {
    const [selectedPlanId, setSelectedPlanId] = useState('1');
    return (
        <SafeAreaView className="flex-1 bg-gray-50">

            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}>
                {/* Plans Grid */}
                <View className="flex-row flex-wrap justify-between mt-4 ">
                    {membershipPlans.map((plan) => (
                        <PlanCard
                            key={plan.id}
                            plan={plan}
                            isSelected={selectedPlanId === plan.id}
                            onPress={() => setSelectedPlanId(plan.id)}
                        />
                    ))}
                </View>

                <View className="mt-8">
                    <Text className="text-xl font-bold text-gray-800 mb-4">Benefits</Text>
                    {benefits.map((benefit, index) => (
                        <View key={index} className="flex-row items-center mb-3">
                            <View className="w-4 h-4 bg-gray-200 rounded-full mr-4" />
                            <Text className="text-base text-gray-700">{benefit}</Text>
                        </View>
                    ))}
                </View>
            </ScrollView>

            {/* Sticky Bottom Button */}
            <View className="absolute bottom-0 w-full p-4 bg-gray-50 border-t border-gray-200">
                <TouchableOpacity
                    className="bg-green-600 rounded-xl p-4 shadow-lg"
                    onPress={() => console.log(`Proceeding with Plan ID: ${selectedPlanId}`)}
                >
                    <Text className="text-white text-center font-bold text-lg">Proceed to Payment</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>

    );

}

export default MembershipPlan;