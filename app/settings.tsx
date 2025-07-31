import React from 'react';
import { Text, SafeAreaView, Button, Pressable, View, Image, TextInput, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome';


const handleGoBack = () => console.log('Go back pressed');
const handleNavigate = (screen) => console.log(`Navigating to ${screen}...`);
const handleLogout = () => console.log('Logout pressed');


const Settings = () => {
    return (
        <SafeAreaView className='flex-1 bg-gray-100 p-2'>
            <View className="mt-8 mx-4">
                <View className="bg-white rounded-lg shadow-sm">
                    <SettingItem title="Profile Settings" onPress={() => handleNavigate('ProfileSettings')} />
                    <SettingItem title="Notification Settings" onPress={() => handleNavigate('NotificationSettings')} />
                    <SettingItem title="Language" onPress={() => handleNavigate('Language')} />
                    <SettingItem title="Feedback" isLast={true} onPress={() => handleNavigate('Language')} />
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

const SettingItem = ({ title, onPress, isLast = false }) => {
    return (
        <TouchableOpacity
            onPress={onPress}
            className={`flex-row justify-between items-center p-4 ${!isLast ? 'border-b border-gray-200' : ''}`}
            disabled={!onPress}
        >
            <Text className="text-base">{title}</Text>
            {onPress && <Icon name="chevron-right" />}
        </TouchableOpacity>
    );
};

export default Settings;