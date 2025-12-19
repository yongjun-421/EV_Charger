import React, { useEffect, useState } from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TouchableOpacity,
    FlatList,
    StatusBar,
    ActivityIndicator,
    Alert,
    RefreshControl
} from 'react-native';
import { router, useRouter } from 'expo-router';
import Icon from 'react-native-vector-icons/FontAwesome6';
import apiClient from '~/api/client';

const VoucherCard = ({ voucher, onPress, onClaimPress }) => {

    const title = voucher.discount_type === 'percentage'
        ? `${parseInt(voucher.discount_value)}% Off`
        : `RM${parseInt(voucher.discount_value)} Off`;

    const formatDate = (dateString) => {
        if (!dateString) return 'No Expiry';

        const date = new Date(dateString);
        return new Intl.DateTimeFormat('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        }).format(date);
    };

    const expiry = formatDate(voucher.end_date);

    const isFree = voucher.claim_type === 'Free Claim';

    return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.8} className='flex-1 relative'  >
            <View className=" mt-8 mb-4 ">
                {/* Top Layer (White Card) */}
                <View className="absolute bg-white rounded-xl h-[80px] -top-8 left-3 right-3 p-4  shadow-sm z-10">
                    <Text className="text-2xl font-bold text-gray-800 text-center">{title}</Text>
                    <Text></Text>
                    {/* Points redemption button */}
                    <View className="absolute bottom-0 right-0 flex-row items-center bg-gray-200 rounded-tl-xl  rounded-br-xl overflow-hidden">
                        <TouchableOpacity
                            onPress={onClaimPress}
                            className="bg-[#4CAF50] p-2 flex-row items-center rounded-tl-xl"
                        >
                            <Text className="px-3 text-white font-semibold">{voucher.points_required || 0}</Text>

                            <Icon name='bolt' size={16} color="white" />
                        </TouchableOpacity>
                    </View>
                </View>
                <View className="bg-[#ADD7AF] rounded-2xl shadow-lg p-4 pt-16 justify-end" style={{ minHeight: 120, }}>
                    <Text className="text-gray-600 text-xs mt-1">Redeem by {expiry}</Text>

                    <Text
                        className="text-gray-800 font-bold text-lg"
                        numberOfLines={1}
                    >
                        {voucher.name}
                    </Text>
                </View>
            </View>
        </TouchableOpacity>
    );
};

const VoucherCenter = () => {
    const router = useRouter();
    const [vouchers, setVouchers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [userPoints, setUserPoints] = useState(0);

    const fetchData = async () => {
        try {
            const [voucherRes, pointsRes] = await Promise.all([
                apiClient.get('/available-vouchers'),
                apiClient.get('/my-points')
            ]);

            setVouchers(voucherRes.data.data);
            setUserPoints(pointsRes.data.data.available_points);
        } catch (error) {
            console.error("Error loading vouchers", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };


    const handleNavigateToDetail = (voucher) => {
        // Pass the voucher object stringified, or just the ID to fetch details
        router.push({
            pathname: 'voucher_detail',
            params: { voucher: JSON.stringify(voucher) }
        });
    };

    const handleClaimVoucher = (voucher) => {
        // Validation: Check Points
        if (voucher.claim_type === 'By Points' && userPoints < voucher.points_required) {
            Alert.alert("Insufficient Points", `You need ${voucher.points_required} points to redeem this.`);
            return;
        }

        const confirmTitle = voucher.claim_type === 'By Points' ? 'Redeem Voucher' : 'Claim Voucher';
        const confirmMsg = voucher.claim_type === 'By Points'
            ? `Spend ${voucher.points_required} points to redeem "${voucher.name}"?`
            : `Claim "${voucher.name}" for free?`;

        Alert.alert(confirmTitle, confirmMsg, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Confirm",
                onPress: async () => {
                    try {
                        await apiClient.post('/claim-voucher', { voucher_id: voucher.id });
                        Alert.alert("Success", "Voucher added to your wallet!");
                        fetchData(); // Refresh points and list
                    } catch (error) {
                        const msg = error.response?.data?.message || "Failed to claim.";
                        Alert.alert("Error", msg);
                    }
                }
            }
        ]);
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView className="flex-1 justify-center items-center bg-gray-100">
                <ActivityIndicator size="large" color="#4CAF50" />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className='flex-1 bg-gray-100'>
            <View className='px-4 py-4 '>
                <Text className='text-lg font-light'>My Bolts</Text>
                <Text className='text-3xl font-semibold text-green-600'>{userPoints}</Text>

            </View>
            <FlatList
                data={vouchers}
                keyExtractor={item => item.id.toString()}
                numColumns={2}
                contentContainerStyle={{ paddingHorizontal: 8 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                ListEmptyComponent={
                    <Text className="text-center text-gray-400 mt-10">No vouchers available right now.</Text>
                }
                renderItem={({ item }) => (
                    <View className="w-1/2 p-2 py-4">
                        <VoucherCard
                            voucher={item}
                            onPress={() => handleNavigateToDetail(item)}
                            onClaimPress={() => handleClaimVoucher(item)}
                        />
                    </View>

                )}
            />
        </SafeAreaView>
    );

}

export default VoucherCenter;