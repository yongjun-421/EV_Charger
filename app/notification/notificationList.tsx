import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { getNotifications } from '~/utils/storage';
import { useFocusEffect } from 'expo-router'; 

const NOTIFICATION_CONFIG = {
    charging: {
        icon: 'bolt',
        color: '#4CAF50',
    },
    reservation: {
        icon: 'date-range',
        color: '#FFB300',
    },
    account: {
        icon: 'account-circle',
        color: '#1E90FF',
    },
    default: {
        icon: 'notifications',
        color: '#9CA3AF',
    }
};

const NotificationItem = ({ item }) => {
    const config = NOTIFICATION_CONFIG[item.type] || NOTIFICATION_CONFIG.default;
    const iconBgColor = config.color + '20';

    return (
        <View className="flex-row items-center bg-white p-4 rounded-xl shadow-sm border border-gray-200">
            <View 
                style={{ backgroundColor: iconBgColor }}
                className="w-12 h-12 rounded-full items-center justify-center mr-4"
            >
                <MaterialIcons name={config.icon} size={24} color={config.color} />
            </View>

            <View className="flex-1">
                <Text className="text-base font-bold text-gray-900">{item.title}</Text>
                <Text className="text-sm text-gray-600 mt-1">{item.message}</Text>
            </View>
            <Text className="text-xs text-gray-400 self-start ml-2 mt-1">{item.time}</Text>
        </View>
    );
};

const NotificationList = () => {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadData = async () => {
        const data = await getNotifications();
        setNotifications(data);
        setLoading(false);
    };

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [])
    );


    const renderEmptyState = () => (
        <View className="flex-1 items-center justify-center py-20">
            <MaterialIcons name="notifications-none" size={64} color="#D1D5DB" />
            <Text className="text-gray-500 text-lg mt-4">No notifications yet</Text>
        </View>
    );

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-gray-100">
                <ActivityIndicator size="large" color="#1E90FF" />
            </View>
        );
    }

    return (
        <View className="flex-1 bg-gray-100 px-4 pt-4">
            <Text className="text-lg font-semibold text-gray-700 mb-4 ml-1">Recent</Text>
            
            <FlatList
                data={notifications}
                renderItem={({ item }) => <NotificationItem item={item} />}
                keyExtractor={(item) => item.id ? item.id.toString() : Math.random().toString()}
                
                contentContainerStyle={{ paddingBottom: 20, flexGrow: 1 }}
                showsVerticalScrollIndicator={false}
                ItemSeparatorComponent={() => <View className="h-3" />}
                
                ListEmptyComponent={renderEmptyState}

            />
        </View>
    );
};

export default NotificationList;