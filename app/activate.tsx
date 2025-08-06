import React, { useState } from 'react';
import {
    Text,
    Alert,
    Pressable,
    SafeAreaView,
    ActivityIndicator,
    TouchableOpacity,
    View,
    Modal,
    ScrollView,
    StatusBar
} from 'react-native';
import Slider from '@react-native-community/slider';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';




const DetailRow = ({ label, value }) => (
    <View className="flex-row justify-between items-center mb-2">
        <Text className="text-gray-500 text-base">{label}</Text>
        <Text className="text-gray-800 font-bold text-base">{value}</Text>
    </View>
);


const ActivationSuccessModal = ({ visible, onClose }) => {
    return (
        <Modal
            animationType="fade"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <Pressable onPress={onClose} className="flex-1 justify-center items-center bg-black/50">
                <Pressable className="w-11/12 bg-white rounded-2xl p-6 items-center shadow-xl">

                    <TouchableOpacity onPress={onClose} className="absolute top-4 right-4">
                        <MaterialIcons name="close" size={28} />
                    </TouchableOpacity>

                    <View className='m-4'>
                        <View className='mt-8 p-8 rounded-full bg-[#87C784]' >
                            <MaterialIcons name="check" size={80} color='#FFFFFF' />
                        </View>
                    </View>

                    <Text className="text-2xl font-bold text-[#81C784] mt-5">
                        Charger Activated!
                    </Text>
                    <Text className="text-base text-gray-600 text-center mt-2">
                        Final amount will be charged after the session completed.
                    </Text>
                    <Text className="text-sm text-gray-500 text-center mt-8">
                        Charger must be disconnected within 15 minutes session completed to avoid <Text className="text-red-500 font-semibold">penalty</Text>
                    </Text>
                </Pressable>
            </Pressable>
        </Modal>
    );
};

const Activate = () => {
    const [sliderState, setSliderState] = useState(0);
    const [isModalVisible, setModalVisible] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('wallet');

    const [walletBalance, setWalletBalance] = useState(1);
    const isWalletBalanceInsufficient = walletBalance < 100;

    const handleActivation = () => {
        // Guard clause to prevent multiple presses while loading
        if (isLoading) return;

        // 1. Show loading state immediately
        setIsLoading(true);

        // 2. Simulate an API call to the charger (e.g., takes 2 seconds)
        setTimeout(() => {
            console.log('Charger responded: Success!');
            // 3. Turn off loading and show the success modal
            setIsLoading(false);
            setModalVisible(true);

            // 4. Set another timer for how long the modal should be visible (e.g., 2 seconds)
            setTimeout(() => {
                // 5. Hide the modal and navigate to the ongoing session screen
                setModalVisible(false);
                console.log('Navigating to Ongoing Session...');

                router.push('ongoingSession')

            }, 2000); // Modal visible duration

        }, 2000); // API call duration
    };
    return (
        <SafeAreaView className='flex-1 bg-[#F5F5F5]'>

            <ActivationSuccessModal
                visible={isModalVisible}
                onClose={() => setModalVisible(false)}
            />
            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}>
                <View className="bg-white rounded-xl shadow-sm p-5 my-4">
                    <Text className="text-lg font-semibold mb-4 text-gray-800">Charger Detail</Text>
                    <DetailRow label="Location" value="TARUMT" />
                    <DetailRow label="Connector" value="CCS 2" />
                    <DetailRow label="Power Output" value="120.0 kW max" />
                    <DetailRow label="Charging Fee" value="MYR 1.05 / kWh" />
                    <DetailRow label="Estimated Charging Time" value="50 min" />
                </View>


                <View className="flex-row justify-between items-center mt-4 mb-2">
                    <Text className="text-lg font-semibold text-gray-800">Vehicle Model</Text>
                    <TouchableOpacity>
                        <Text className="text-[#81C784] font-semibold">Change</Text>
                    </TouchableOpacity>
                </View>


                <View className="bg-white rounded-xl shadow-sm p-5">
                    <View className="flex-row justify-between">
                        <View>
                            <Text className="text-xl font-bold text-gray-900">Xiaomi SU7 Max</Text>
                            <Text className="text-gray-500 mt-1">SYA 9626</Text>
                            <Text className="text-gray-500">101 kWh (Type 2 (AC), CCS 2 (DC))</Text>
                        </View>
                        <View className="items-end">
                            <Text className="text-gray-500">Charging State</Text>

                            <Text className="text-4xl font-bold text-[#81C784]">{sliderState}%</Text>
                        </View>
                    </View>
                    <Slider
                        value={sliderState}
                        onValueChange={(value) => { setSliderState(value) }}
                        // onSlidingComplete=
                        style={{ width: '100%', height: 40, marginTop: 10, }}
                        step={1}
                        minimumValue={0}
                        maximumValue={100}
                        minimumTrackTintColor="#81C784"
                        maximumTrackTintColor="#E5E7EB"
                        thumbTintColor="#81C784"
                    //TODO
                    />
                </View>

                <Text className="text-lg font-semibold text-gray-800 mt-6 mb-2">Payment Method</Text>

                <TouchableOpacity onPress={() => setSelectedPaymentMethod('wallet')}>
                    <View className={`bg-white rounded-xl shadow-sm overflow-hidden border-2 
                        ${selectedPaymentMethod === 'wallet' ? 'border-[#81C784]' : 'border-transparent'}`}
                    >
                        <View className="p-4 flex-row justify-between items-start">
                            <Text className="text-xl font-bold text-gray-900 ">Wallet</Text>
                            <View className="items-end">
                                <Text className="text-[#81C784] font-bold text-3xl">{walletBalance.toFixed(2)}</Text>
                                <Text className="text-gray-500 ">MYR</Text>
                            </View>
                        </View>
                        {isWalletBalanceInsufficient && selectedPaymentMethod === 'wallet' && (
                            <>
                                <Text className="text-[#F44236] text-xs px-4 -mt-2 mb-3">
                                    Please have at least MYR 100.00 in wallet before start charger
                                </Text>
                                <TouchableOpacity className="bg-[#81C784] p-3">
                                    <Text className="text-white text-center font-bold text-base">Top Up</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => setSelectedPaymentMethod('card')} className="mt-4">
                    <View className={`bg-white rounded-xl shadow-sm border-2
                        ${selectedPaymentMethod === 'card' ? 'border-[#81C784]' : 'border-transparent'}`}
                    >
                        <View className='p-4 flex-row justify-between items-start'>

                            <Text className="text-xl font-bold text-gray-900">Linked Bank Card</Text>
                            <View className="items-end">
                                <Text className="text-lg text-gray-700">Visa 4678</Text>
                            </View>
                        </View>
                        {selectedPaymentMethod === 'card' && (
                            <Text className="text-[#F44236] text-xs mb-3 px-4">
                                Balance should be at least MYR 200.00 in bank account before start charger
                            </Text>
                        )}


                    </View>
                    <View className="h-10 items-center justify-center mt-2">

                    </View>
                </TouchableOpacity>



            </ScrollView>

            <View className="absolute bottom-0 w-full bg-[#F5F5F5] p-4 pt-2">
                <TouchableOpacity
                    onPress={handleActivation}
                    disabled={isLoading} // Disable the button while loading
                    activeOpacity={0.8}
                    className={`rounded-xl p-4 shadow-lg flex-row justify-center items-center 
                        ${isLoading ? 'bg-[#81C784]' : 'bg-[#81C784]'}`}
                >
                    {isLoading ? (
                        // Show a loading spinner when loading
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        // Show the text when not loading
                        <Text className="text-white text-center font-bold text-lg">Start Charger</Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

export default Activate;