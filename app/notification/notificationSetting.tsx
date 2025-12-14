import React from 'react';
import { View, Text, Switch, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNotificationSettingsViewModel } from '~/viewModels/useNotificationSettingsViewModel';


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
    const { state, actions } = useNotificationSettingsViewModel();
    const { isLoading, error, settings, hasNotiPermission } = state;


    if (!hasNotiPermission && !isLoading) {
        return (
            <View className="flex-1 justify-center items-center">
                <Text className="mb-2 text-gray-600">Please Enable Notification Permission</Text>
                <Pressable onPress={actions.requestPermission} className="bg-blue-500 py-2 px-4 rounded-lg">
                    <Text className="text-white font-semibold">Enable Notification Permission</Text>
                </Pressable>
            </View>
        );
    }

    if (isLoading) {
        return (
            <View className="flex-1 justify-center items-center">
                <ActivityIndicator size="large" color="#4CAF50" />
            </View>
        );
    }

    if (error) {
        return (
            <View className="flex-1 justify-center items-center">
                <Text className="text-red-500">{error}</Text>
            </View>
        );
    }

    return (
        <ScrollView 
            className="flex-1 bg-gray-100 p-4" 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}
        >
            <View>
                <SettingsRow
                    label="Allow Notifications"
                    value={settings.allow_all}
                    onValueChange={() => actions.handleToggle('allow_all')}
                    icon="notifications"
                    iconBgColor="#8A2BE2"
                />
                <Text className="text-sm text-gray-500 mt-2 px-1">
                    Receive push notifications for all updates.
                </Text>
            </View>

            {settings.allow_all && (
                <>
                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Account</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Account Updates"
                            value={settings.account_updates}
                            onValueChange={() => actions.handleToggle('account_updates')}
                        />
                    </View>

                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Charging</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Charging Updates"
                            value={settings.charging_updates}
                            onValueChange={() => actions.handleToggle('charging_updates')}
                        />
                    </View>

                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Reservation</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Reservation Updates"
                            value={settings.reservation_updates}
                            onValueChange={() => actions.handleToggle('reservation_updates')}
                        />
                    </View>
                </>
            )}
        </ScrollView>
    );
};

export default NotificationSettings;