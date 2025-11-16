import React, { useState } from 'react';
import { View, Text, Switch, ScrollView, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { registerForPushNotificationsAsync } from '~/services/notificationService';

const SettingsRow = ({ label, value, onValueChange, icon, iconBgColor }) => {
    const iconContainerStyle = `w-8 h-8 rounded-lg items-center justify-center mr-4`;
    return (
        <View className="flex-row items-center justify-between bg-white rounded-xl shadow-xl p-4 border border-gray-300">
            <View className="flex-row items-center">
                {icon && (
                    <View className={iconContainerStyle} style={{ backgroundColor: iconBgColor }}>
                        <MaterialIcons name={icon} size={20} color="white" />
                    </View>
                )}
                <Text className="text-base text-gray-800">{label}</Text>
            </View>
            <Switch
                value={value}
                onValueChange={onValueChange}
                trackColor={{ false: '#767577', true: '#4CAF50' }}
                thumbColor={value ? '#f4f3f4' : '#f4f3f4'}
                ios_backgroundColor="#3e3e3e"
            />
        </View>
    );
};

const NotificationSettings = () => {
    // State to manage all notification toggles
    const [settings, setSettings] = useState({
        allowAll: true,
        accountUpdates: true,
        chargingUpdates: true,
        reservationUpdates: true,
    });

    const handleToggle = (key) => {
        setSettings(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleMasterToggle = (value) => {
        setSettings(prev => ({ ...prev, allowAll: value }));
    };

    const test = () => {
        registerForPushNotificationsAsync().then(token => {
            apiClient.post('/store-device-token', {
                member_id: 1,
                device_token: token,
            })
                .then(() => {
                    console.log('Push notification token registered successfully!');
                })
                .catch(() => {
                    console.log('Failed to register push notification token.');
                });
        });
    };

    const testNoti = () => {
        apiClient.post('/send-push-notification').then(() => {
            console.log('Test notification sent successfully!');
        }).catch(() => {
            console.log('Failed to send test notification.');
        });
    }
    return (
        <ScrollView className="flex-1 bg-gray-100 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, }}>
            <Pressable onPress={test} className="mb-6 bg-blue-500 rounded-lg p-4 items-center">
                <Text className="text-white font-semibold">Test Push Notification Registration</Text>
            </Pressable>

            <Pressable onPress={testNoti} className="mb-6 bg-green-500 rounded-lg p-4 items-center">
                <Text className="text-white font-semibold">Send Test Notification</Text>
            </Pressable>
            <View className="mb-4">
                <SettingsRow
                    label="Allow Notifications"
                    value={settings.allowAll}
                    onValueChange={handleMasterToggle}
                    icon="notifications"
                    iconBgColor="#8A2BE2"
                />
                <Text className="text-sm text-gray-500 mt-2 px-1">
                    Receive push notifications for all updates.
                </Text>
            </View>

            {settings.allowAll && (
                <>
                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Charging</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Charging Updates"
                            value={settings.chargingUpdates}
                            onValueChange={() => handleToggle('chargingStarted')}
                        />
                    </View>

                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Reservation</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Reservation Updates"
                            value={settings.reservationUpdates}
                            onValueChange={() => handleToggle('reservationConfirmed')}
                        />
                    </View>

                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Account</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Profile Updates"
                            value={settings.accountUpdates}
                            onValueChange={() => handleToggle('accountUpdates')}
                        />
                    </View>
                </>
            )}
        </ScrollView>
    );
};

export default NotificationSettings;