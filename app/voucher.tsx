import React from 'react';
import {
    SafeAreaView,
    View,
    Text,
    TouchableOpacity,
    FlatList,
    StatusBar
} from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome6';

const voucherData = [
    { id: '1', title: 'RM10 Off', points: 0, userGroup: 'All Users', expiryDate: '01/01/2026' },
    { id: '2', title: 'RM15 Off', points: 150, userGroup: 'All Users', expiryDate: '01/01/2026' },
    { id: '3', title: 'qq', points: 50, userGroup: 'All Users', expiryDate: '01/01/2026' },
    { id: '4', title: 'RM20 Off', points: 200, userGroup: 'All Users', expiryDate: '01/01/2026' },
    { id: '5', title: 'qq', points: 300, userGroup: 'All Users', expiryDate: '01/01/2026' },
    { id: '6', title: '50% Off', points: 500, userGroup: 'All Users', expiryDate: '01/01/2026' },
    { id: '7', title: 'RM5 Off', points: 0, userGroup: 'All Users', expiryDate: '01/01/2026' },
];

const handleNavigateToDetail = (voucherId, voucherTitle) => {
    alert('Navigating to details for "${voucherTitle}" (ID: ${voucherId})');
    // In a real app with React Navigation, you would use:
    // navigation.navigate('VoucherDetailScreen', { voucherId: voucherId });
};
const handleRedeemVoucher = (voucherId, voucherTitle, points) => {
    alert('Redeem Voucher Are you sure you want to spend ${points} points to redeem "${voucherTitle}"?'
    );
    // Add your logic to handle the redemption here
};

const VoucherCard = ({ voucher, onPress, onRedeemPress }) => {
    return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
            <View className="relative mt-4">
                {/* Bottom Layer (Green Card) */}
                <View className="bg-[#ADD7AF] rounded-2xl shadow-lg p-4 pt-16">
                    <Text className="text-gray-800 font-bold">{voucher.userGroup}</Text>
                    <Text className="text-gray-600 text-xs mt-1">Redeem by {voucher.expiryDate}</Text>
                </View>

                {/* Top Layer (White Card) */}
                <View className="absolute bg-white rounded-xl h-24 -top-8 left-4 right-4 p-4 overflow-hidden">
                    <Text className="text-2xl font-bold text-gray-800 text-center">{voucher.title}</Text>
                    
                    {/* Points redemption button */}
                    <View className="absolute bottom-0 right-0 flex-row items-center bg-gray-200 rounded-tl-xl overflow-hidden">
                        <Text className="px-3 text-gray-700 font-semibold">{voucher.points}</Text>
                        <TouchableOpacity 
                            onPress={onRedeemPress} 
                            className="bg-[#4CAF50] p-2"
                        >
                            <Icon name='bolt' size={16} color="white" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </TouchableOpacity>
    );
};

const Voucher = () => {
    return (
        <SafeAreaView className='flex-1 bg-gray-100 justify-center p-2'>
            <FlatList
                data={voucherData}
                keyExtractor={item => item.id}
                numColumns={2}
                contentContainerStyle={{ paddingHorizontal: 8 }}
                renderItem={({ item }) => (
                  <View className="w-1/2 p-2 py-4">
                        <VoucherCard 
                            voucher={item} 
                            onPress={() => handleNavigateToDetail(item.id, item.title)}
                            onRedeemPress={() => handleRedeemVoucher(item.id, item.title, item.points)}
                        />
                    </View>
              
                )}
            />
        </SafeAreaView>
    );

}

export default Voucher;