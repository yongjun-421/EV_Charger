import React, { useState } from 'react';
import { View, Text, Switch, ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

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
        chargingStarted: true,
        chargingCompleted: false,
        chargingInterrupted: true,
        reservationConfirmed: true,
        reservationReminder: true,
    });

    const handleToggle = (key) => {
        setSettings(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleMasterToggle = (value) => {
        setSettings(prev => ({ ...prev, allowAll: value }));
    };

    return (
        <ScrollView className="flex-1 bg-gray-100 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, }}>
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
                            label="Charging Started"
                            value={settings.chargingStarted}
                            onValueChange={() => handleToggle('chargingStarted')}
                        />
                        <SettingsRow
                            label="Charging Completed"
                            value={settings.chargingCompleted}
                            onValueChange={() => handleToggle('chargingCompleted')}
                        />
                        <SettingsRow
                            label="Session Interrupted"
                            value={settings.chargingInterrupted}
                            onValueChange={() => handleToggle('chargingInterrupted')}
                        />
                    </View>

                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Reservation</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Reservation Confirmed"
                            value={settings.reservationConfirmed}
                            onValueChange={() => handleToggle('reservationConfirmed')}
                        />
                        <SettingsRow
                            label="Reservation Reminder"
                            value={settings.reservationReminder}
                            onValueChange={() => handleToggle('reservationReminder')}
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