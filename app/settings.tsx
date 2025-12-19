import React from 'react';
import { Text, SafeAreaView, Button, Pressable, View, Image, TextInput, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import {Link, router} from 'expo-router';
import { navigate } from 'expo-router/build/global-state/routing';
import { useAuth } from '~/context/AuthContext';


const SettingItem = ({ title, onPress, isLast = false }) => {
    return (
        <TouchableOpacity
            onPress={onPress}
            className={`flex-row justify-between items-center p-4 ${!isLast ? 'border-b border-gray-200' : ''}`}
            disabled={!onPress}
        >
            <Text className="text-lg text-gray-800 font-base">{title}</Text>
            {onPress && <MaterialIcons name="chevron-right" size={20} />}
        </TouchableOpacity>
    );
};

const Settings = () => {
    const {logout} = useAuth();
    const handleNavigate = (screen) => console.log(`Navigating to ${screen}...`);
    const handleLogout = () => {logout()};

    return (
        <SafeAreaView className='flex-1 bg-gray-100 p-2'>
            <View className="mt-4 mx-4">
                <View className="bg-white rounded-lg shadow-lg">
                    {/* <SettingItem title="Profile Settings" onPress={() => handleNavigate('ProfileSettings')} /> */}
                    <SettingItem title="Notification Settings" onPress={() => router.push({pathname : 'notification/notificationSetting'})} />
                    {/* <SettingItem title="Language" onPress={() => handleNavigate('Language')} /> */}
                    {/* <SettingItem title="Feedback" isLast={true} onPress={() => handleNavigate('Language')} /> */}
                </View>
            </View>

            <View className="absolute bottom-10 w-full px-6">
                <TouchableOpacity
                    className="bg-red-500 rounded-xl p-4"
                    onPress={handleLogout}
                >
                    <Text className="text-white text-center font-bold text-lg">Logout</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};



export default Settings;