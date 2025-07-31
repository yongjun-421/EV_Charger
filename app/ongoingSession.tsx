import React, { useState, useEffect } from 'react';
import { 
    Text, 
    SafeAreaView, 
    TouchableOpacity, 
    View, 
    ScrollView, 
    StatusBar, 
    Image 
} from 'react-native';
import * as Progress from 'react-native-progress';
import Icon from 'react-native-vector-icons/FontAwesome6';


const DetailRow = ({ label, value }) => (
    <View className="flex-row justify-between items-center mb-2">
        <Text className="text-gray-500 text-base">{label}</Text>
        <Text className="text-gray-800 font-bold text-base">{value}</Text>
    </View>
);

const OngoingSession = () => {
    const [progress, setProgress] = useState(0.1); 
    const [kwh, setKwh] = useState(22);
    const [seconds, setSeconds] = useState(0); 
    const [fee, setFee] = useState(23.10);

    const [isCharging, setIsCharging] = useState(true);

    useEffect(() => {
        if (!isCharging) return; 

        const interval = setInterval(() => {
            setProgress(prev => {
                const newProgress = prev + 0.0001;
                if (newProgress >= 1) {
                    setIsCharging(false); 
                    return 1;
                }
                return newProgress;
            });
            // setKwh(prev => prev + 0.8);
            setSeconds(prev => prev + 1);
            // setFee(prev => prev + 0.95);
        }, 1000); // 

        return () => clearInterval(interval);
    }, [isCharging]);
    
    const formatTime = (totalSeconds) => {
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return { mins, secs };
    };
    
    const { mins, secs } = formatTime(seconds);

    return (
        <SafeAreaView className='flex-1 bg-gray-50'>
            <StatusBar barStyle="dark-content" />

            {/* Header */}
            <View className="flex-row items-center justify-between p-4">
                <TouchableOpacity className="p-1">
                    <Icon name='arrow-left' size={24} color="#000" />
                </TouchableOpacity>
                <Text className="text-2xl font-bold">Ongoing Session</Text>
                <TouchableOpacity className="p-1">
                    <Icon name="headset" size={24} color="#000" />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}>

                <View className="flex-row items-center">
                    <Image 
                        source={{ uri: 'https://mi-home.pl/cdn/shop/files/SU7-1600px_1.png?v=1704877718' }} 
                        className="w-32 h-32"
                        resizeMode="stretch"
                    />
                    <View className="ml-4">
                        <Text className="text-lg font-bold text-gray-800">Xiaomi SU7 Max</Text>
                        <Text className="text-gray-500">SYA 9626</Text>
                        <Text className="text-[#4CAF50] font-semibold mt-1">
                            {isCharging ? 'Is Charging Now' : 'Is Fully Charged'}
                        </Text>
                    </View>
                </View>

                <View className="items-center justify-center my-8">
                    <Progress.Circle 
                        size={180} 
                        progress={progress} 
                        thickness={16}
                        color={isCharging ? '#81C784' : '#4ade80'} 
                        unfilledColor="#D9D9D9"
                        borderWidth={0}
                        strokeCap='round'
                        
                    />
                    <View className="absolute items-center">
                        <View className="flex-row items-baseline">
                            <Text className="text-5xl font-bold text-[#4CAF50]">{Math.floor(progress * 100)}</Text>
                            <Text className="text-4xl font-bold text-[#4CAF50]">%</Text>
                        </View>
                        <Text className="text-[#4CAF50] text-lg text-xl">{kwh.toFixed(1)} kWh</Text>
                        <Text className="text-[#4CAF50]">consumed</Text>
                    </View>
                </View>

                <View className="bg-white rounded-xl shadow-lg p-5 mb-4 items-center">
                    <Text className="text-gray-800 font-semibold mb-2 text-xl">Charging Time</Text>
                    <View className="flex-row items-baseline i">
                        <Text className="text-4xl font-bold text-[#4CAF50]">{mins}</Text>
                        <Text className="text-lg text-[#4CAF50] mx-1">minutes</Text>
                        <Text className="text-4xl font-bold text-[#4CAF50]">{secs}</Text>
                        <Text className="text-lg text-[#4CAF50] ml-1">secs</Text>
                    </View>
                    <Text className="text-gray-400 mt-1">
                        {isCharging ? 'Estimated remaining time: 39 minutes' : 'Charging Completed'}
                    </Text>
                </View>
                
                <View className="bg-white rounded-xl shadow-lg p-5">
                    <Text className="text-gray-800 font-semibold mb-3">Charging Detail</Text>
                    <DetailRow label="Connector" value="CCS 2" />
                    <DetailRow label="Power Output" value="120.0 kW max" />
                    <DetailRow label="Charging Fee" value="MYR 1.05 / kWh" />
                    <DetailRow label="Payment Method" value="Wallet" />
                </View>

                <View className="mt-8 px-2">
                    <View className="flex-row justify-between mb-2">
                        <Text className="text-gray-500 text-base">Fee</Text>
                        <Text className="text-gray-800 text-base">MYR {fee.toFixed(2)}</Text>
                    </View>
                    <View className="flex-row justify-between mb-4">
                        <Text className="text-gray-500 text-base">Discount</Text>
                        <Text className="text-gray-800 text-base">MYR 0.00</Text>
                    </View>
                    <View className="flex-row justify-between border-t border-gray-200 pt-2">
                        <Text className="text-gray-900 font-bold text-lg">Total Fee</Text>
                        <Text className="text-gray-900 font-bold text-lg">MYR {fee.toFixed(2)}</Text>
                    </View>
                </View>

            </ScrollView>

            <View className="absolute bottom-0 w-full p-4 bg-gray-50">
                <TouchableOpacity 
                    className={`rounded-xl p-4 shadow-lg ${isCharging ? 'bg-red-500' : 'bg-green-600'}`}
                    onPress={() => setIsCharging(!isCharging)}
                >
                    <Text className="text-white text-center font-bold text-lg">
                        {isCharging ? 'End Charging' : 'Complete Session'}
                    </Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

export default OngoingSession;