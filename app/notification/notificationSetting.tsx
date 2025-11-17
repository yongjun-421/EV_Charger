import React, { useState, useEffect, use } from 'react';
import { View, Text, Switch, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { registerForPushNotificationsAsync , ensureNotificationPermissions } from '~/services/notificationService';
import { useIsFocused } from '@react-navigation/native';
import { storeData, getData } from '~/utils/storage';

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
    const isFocused = useIsFocused();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [settings, setSettings] = useState([]);
    const [hasNotiPermission, setHasNotiPermision] = useState(false);

    const handleToggle = (key) => {
        const newSettings = { ...settings, [key]: !settings[key] };
        setSettings(newSettings);
        updateNotificationSettings(newSettings);
    };
    useEffect(() => {
        async function checkPermission(){
            const hasPermission = await ensureNotificationPermissions();
            setHasNotiPermision(hasPermission);
            if (!hasPermission) {
                return; 
            }
        }
        async function initPush() {
            const token = await registerForPushNotificationsAsync();
            const storedToken = await getData('device_token');
            if (token && token !== storedToken) {
                await apiClient.post('/store-device-token', {
                    member_id: 1,
                    device_token: token,
                }).then(() => {
                    storeData('device_token', token);
                    console.log('Push notification token registered successfully!');
                }).catch(() => {
                    console.log('Failed to register push notification token.');
                });
            }else{
                console.log("Token is up to date. No server call needed.");
            }
        }
        const getNotificationSettings = async () => {
            setIsLoading(true);
            try {
                const response = await apiClient.get(`/notification-settings/${1}`);
                if (response) {
                    setSettings(response.data);             
                }
            } catch (error) {
                setError('Failed to load notification settings.' . error);
            }
        };
        checkPermission();
        initPush();
        getNotificationSettings();
        setTimeout(() => { setIsLoading(false); }, 700);
    }, [isFocused]);

    const updateNotificationSettings = async (currentSettings) => {
        try{
            const notificationSettings = {
                member_id : 1,
                allow_all : currentSettings.allow_all,
                account_updates : currentSettings.account_updates,
                charging_updats : currentSettings.charging_updats,
                charging_completed : currentSettings.charging_completed,
                charging_interrupted : currentSettings.charging_interrupted,
                reservation_confirmed : currentSettings.reservation_confirmed,
                reservation_reminder : currentSettings.reservation_reminder,
            }
            apiClient.put(`/notification-settings`,notificationSettings)
            .then((response)=>{
                console.log("success");
            }).catch(()=>{
                console.log("error");
            })
        } catch (e){
            console.log(e)
        }
    };
    if(!hasNotiPermission){
        return (
            <View className="flex-1 justify-center items-center">
                <Text>Please Enable Notification Permission</Text>
                <Pressable onPress={()=>{ensureNotificationPermissions()}}>
                    <Text>Enable Notification Permission</Text>
                </Pressable>
            </View>
        );
    }

    if(isLoading) {
        return (
        <View className="flex-1 justify-center items-center">
            <ActivityIndicator size="large" color="#0000ff" />
        </View>
        );
    }

    if(error) {
        return (
        <View className="flex-1 justify-center items-center">
            <Text className="text-red-500">{error}</Text>
        </View>
        );
    }

    return (
        <ScrollView className="flex-1 bg-gray-100 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, }}>
            <View>
                <SettingsRow
                    label="Allow Notifications"
                    value={settings.allow_all}
                    onValueChange={() => handleToggle('allow_all')}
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
                            onValueChange={() => handleToggle('account_updates')}
                        />
                    </View>

                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Charging</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Charging Updates"
                            value={settings.charging_updates}
                            onValueChange={() => handleToggle('charging_updates')}
                        />
                    </View>
                    <View className="pt-2">
                        <SettingsRow
                            label="Charging Completed"
                            value={settings.charging_completed}
                            onValueChange={() => handleToggle('charging_completed')}
                        />
                    </View>

                    <View className="pt-2">
                        <SettingsRow
                            label="Charging Interrupted"
                            value={settings.charging_interrupted}
                            onValueChange={() => handleToggle('charging_interrupted')}
                        />
                    </View>


                    <Text className="text-lg font-semibold text-gray-700 mt-6 mb-3 px-1">Reservation</Text>
                    <View className="space-y-2">
                        <SettingsRow
                            label="Reservation Confirmed"
                            value={settings.reservation_confirmed}
                            onValueChange={() => handleToggle('reservation_confirmed')}
                        />
                    </View>
                    <View className="pt-2">
                        <SettingsRow
                            label="Reservation Reminder"
                            value={settings.reservation_reminder}
                            onValueChange={() => handleToggle('reservation_reminder')}
                        />
                    </View>
                </>
            )}
        </ScrollView>
    );
};

export default NotificationSettings;