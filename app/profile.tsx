import React from 'react';
import Icon from 'react-native-vector-icons/FontAwesome';
import { SafeAreaView, ScrollView, Text, View, TouchableOpacity, FlatList } from 'react-native';

const TierCard = ({ tier, isCurrentTier }) => {
    return (
        <View className="bg-green-100 rounded-2xl p-4 w-64 mr-4 shadow-sm relative overflow-hidden">
            {isCurrentTier && (
                <View className="absolute top-0 left-0 bg-green-500 px-3 py-1 rounded-br-lg">
                    <Text className="text-white text-xs font-bold">MY TIER</Text>
                </View>
            )}

            <View className="mt-4">
                <Text className="text-2xl font-bold text-gray-800">{tier.name}</Text>
                <Text className="text-gray-500">{tier.boltsToGo} Bolts to {tier.nextTier}</Text>
            </View>

            <View className="mt-6 relative items-center">
                <View className="w-full h-2 bg-white rounded-full">
                    <View className="h-2 bg-green-400 rounded-full" style={{ width: `${tier.progress}%` }} />
                </View>
                <View className="absolute" style={{ left: `${tier.progress - 5}%`, top: -8 }}>
                    <Icon name="bolt" size={24} color="#facc15" />
                </View>
            </View>

            <View className="flex-row mt-6">
                {tier.benefits.map((benefit, index) => (
                    <View key={index} className="bg-green-500/80 rounded-full px-3 py-1 mr-2">
                        <Text className="text-white text-xs font-semibold">{benefit}</Text>
                    </View>
                ))}
            </View>

            <TouchableOpacity className="absolute bottom-4 right-4">
                <Text className="text-gray-700 font-semibold">
                    View My Benefits <Icon name="chevron-right" size={12} />
                </Text>
            </TouchableOpacity>
        </View>
    );
};


const tiers = [
    { id: '1', name: 'Bronze', boltsToGo: 786, nextTier: 'Silver', progress: 40, benefits: ['1.5x Boosting', '1% Discount'], isCurrent: true },
    { id: '2', name: 'Silver', boltsToGo: 1500, nextTier: 'Gold', progress: 0, benefits: ['2.0x Boosting', '3% Discount'], isCurrent: false },
    { id: '3', name: 'Gold', boltsToGo: 3000, nextTier: 'Platinum', progress: 0, benefits: ['2.5x Boosting', '5% Discount'], isCurrent: false },
];

const accountLinks = ['My Vehicles', 'My Favorites', 'Notification', 'Help and Support'];

const AccountStat = ({ iconName, value, label }) => (
    <View className="items-center flex-1">
        <View className="bg-green-400 w-14 h-14 rounded-full justify-center items-center mb-2">
            <Icon name={iconName} size={24} color="white" />
        </View>
        <Text className="font-bold text-lg text-gray-800">{value}</Text>
        <Text className="text-gray-500 text-sm">{label}</Text>
    </View>
);

const Profile = () => {
    return (
        <SafeAreaView className="flex-1 bg-gray-100">
            <ScrollView showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View className="flex-row justify-between items-center p-4">
                    <Text className="text-3xl font-bold text-gray-800">Hello, [User]</Text>
                    <View className="flex-row">
                        <TouchableOpacity className="p-2">
                            <Icon name="bell" size={24} color="#374151" />
                        </TouchableOpacity>
                        <TouchableOpacity className="p-2">
                            <Icon name="cog" size={24} color="#374151" />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Membership Section */}
                <View className="px-4 mt-4">
                    <View className="flex-row justify-between items-center">
                        <View>
                            <Text className="text-xl font-bold text-gray-800">Membership</Text>
                            <Text className="text-gray-500">57 Days Left</Text>
                        </View>
                        <View className="flex-row items-center">
                            <View className="bg-green-500 rounded-full px-3 py-1 mr-4">
                                <Text className="text-white text-xs font-bold">ACTIVATED</Text>
                            </View>
                            <TouchableOpacity>
                                <Text className="text-green-600 font-semibold">Renew Now</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* Horizontal Tiers List */}
                <FlatList
                    horizontal
                    data={tiers}
                    renderItem={({ item }) => <TierCard tier={item} isCurrentTier={item.isCurrent} />}
                    keyExtractor={item => item.id}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ padding: 16 }}
                />

                <View className="px-4 mt-2">
                    <Text className="text-xl font-bold text-gray-800 mb-3">My Account</Text>
                    <View className="bg-green-100 rounded-2xl p-4 flex-row justify-around items-center">
                        <AccountStat iconName="google-wallet" value="88.88" label="Wallet (MYR)" />
                        <View className="w-px h-16 bg-green-300" />
                        <AccountStat iconName="bolt" value="286" label="Bolts" />
                        <View className="w-px h-16 bg-green-300" />
                        <AccountStat iconName="ticket" value="286" label="Vouchers" />
                    </View>
                </View>

                {/* Account Links */}
                <View className="px-4 mt-6">
                    {accountLinks.map((link, index) => (
                        <TouchableOpacity key={index} className="flex-row items-center mb-5">
                            <View className="w-3 h-3 bg-green-500 rounded-full mr-4" />
                            <Text className="text-lg text-gray-700">{link}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

export default Profile;