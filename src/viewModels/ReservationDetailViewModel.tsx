import { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';
export const useReservationDetailViewModel = () => {
    const {user, token} = useAuth();
    const router = useRouter();
    const { reservationId } = useLocalSearchParams();

    // Data State
    const [reservationData, setReservationData] = useState(null);
    const [timeSlot, setTimeSlot] = useState({
        date: new Date(),
        startTime: new Date(),
        endTime: new Date(),
    });

    // UI/Loading State
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);

    // Modal State
    const [modalVisible, setModalVisible] = useState(false); // Cancel Confirmation
    const [statusModalVisible, setStatusModalVisible] = useState(false); // Success/Error Message
    const [statusModalConfig, setStatusModalConfig] = useState({
        header: "", text: "", isError: false, onAction: () => {}
    });

    // Helpers
    const createDateFromTimeString = (timeString) => {
        if (!timeString) return new Date();
        const [hours, minutes] = timeString.split(':');
        const date = new Date();
        date.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        return date;
    };

    const fetchLatestData = async () => {
        if (!reservationId || !user ||!token) return;
        try {
            setIsLoading(true);
            const response = await apiClient.get(`/reservations/detail/${reservationId}`);
            const data = response.data.data || response.data;
            setReservationData(data);
            
            // Set initial values
            setTimeSlot({
                date: new Date(data.date),
                startTime: createDateFromTimeString(data.start_time),
                endTime: createDateFromTimeString(data.end_time),
            });
        } catch (error) {
            console.error("Fetch error:", error);
            showStatusModal("Error", "Failed to load reservation details.", true, () => router.back());
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchLatestData();
    }, [reservationId, token, user]);

    // Handlers
    const handleDateChange = (event, selectedDate) => {
        if (selectedDate) setTimeSlot(prev => ({ ...prev, date: selectedDate }));
    };

    const handleStartTimeChange = (event, selectedTime) => {
        if (selectedTime) setTimeSlot(prev => ({ ...prev, startTime: selectedTime }));
    };

    const handleEndTimeChange = (event, selectedTime) => {
        if (selectedTime) setTimeSlot(prev => ({ ...prev, endTime: selectedTime }));
    };

    const openModal = () => setModalVisible(true);
    const closeModal = () => setModalVisible(false);

    // API Actions
    const handleUpdateAPI = async () => {
        setIsUpdating(true);
        try {
            const payload = {
                date: timeSlot.date.toISOString().split('T')[0],
                start_time: timeSlot.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
                end_time: timeSlot.endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
            };
            await apiClient.put(`/reservations/${reservationId}`, payload);
            
            showStatusModal("Success", "Reservation updated successfully", false, () => {
                setStatusModalVisible(false);
                fetchLatestData();
            });
        } catch (error) {
            console.error(error);
            showStatusModal("Update Failed", error.response?.data?.message || "Could not update.", true);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleCancelAPI = async () => {
        closeModal();
        setIsUpdating(true);
        try {
            await apiClient.put(`/reservations/${reservationId}/cancel`);
            showStatusModal("Cancelled", "Reservation has been cancelled.", false, () => router.back());
        } catch (error) {
            showStatusModal("Error", error.response?.data?.message || "Failed to cancel", true);
        } finally {
            setIsUpdating(false);
        }
    };

    const showStatusModal = (header, text, isError, onAction = () => setStatusModalVisible(false)) => {
        setStatusModalConfig({ header, text, isError, onAction });
        setStatusModalVisible(true);
    };

    return {
        reservationData,
        timeSlot,
        today: new Date(),
        isLoading,
        isUpdating,
        modalVisible,
        openModal,
        closeModal,
        handleDateChange,
        handleStartTimeChange,
        handleEndTimeChange,
        handleUpdateAPI,
        handleCancelAPI,
        
        // Status Modal (For Error/Success)
        statusModalVisible,
        setStatusModalVisible,
        statusModalConfig
    };
};