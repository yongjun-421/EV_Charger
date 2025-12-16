import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router'; 
import { getNotifications } from '~/utils/storage';

export const useNotificationListViewModel = () => {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const loadData = async () => {
        try {
            const data = await getNotifications();
            setNotifications(data);
        } catch (error) {
            console.error("Error loading notifications:", error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [])
    );

    return {
        notifications,
        loading
    };
};