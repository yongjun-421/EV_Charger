import { useState, useEffect } from 'react';
import { router } from 'expo-router';
import { useAuth } from '~/context/AuthContext';
import { ReservationService } from '../services/ReservationService';

export const useReservationHistoryViewModel = () => {
    const { user, token } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [reservations, setReservations] = useState([]);
    const [refreshing, setRefreshing] = useState(false);

    const fetchData = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await ReservationService.getReservations();
            const result = response.data.data ? response.data.data : response.data;
            setReservations(result);
        } catch (e) {
            console.error(e);
            setError(e.response?.data?.message || e.message || "Failed to load reservations");
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (!user || !token) {
            return;
        }
        fetchData();
    }, [user, token]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const handleNavigation = (id) => {
        router.push({
            pathname: "/reservation/reservation_detail",
            params: { reservationId: id }
        });
    };

    return {
        state: {
            isLoading,
            error,
            reservations,
            refreshing
        },
        actions: {
            onRefresh,
            handleNavigation
        }
    };
};