import { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';
export const useReserveViewModel = () => {
    const { stationId } = useLocalSearchParams();
    const router = useRouter();
    const {user, token} = useAuth();
    // Data State
    const [stationData, setStationData] = useState(null);
    const [timeSlot, setTimeSlot] = useState({
        date: new Date(),
        startTime: null,
        endTime: null,
    });
    const [selectedBay, setSelectedBay] = useState(null);
    
    // UI State
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    // Modal State
    const [modalVisible, setModalVisible] = useState(false); // Success Modal
    const [errorModalVisible, setErrorModalVisible] = useState(false); // Error Modal
    const [modalMessage, setModalMessage] = useState('');

    // Fetch Data
    useEffect(() => {
        if (!stationId || !user || !token) return;
        const fetchData = async () => {
            setError(null);
            setIsLoading(true);
            try {
                const { data } = await apiClient.get(`/stations/${stationId}`);
                setStationData(data);
            } catch (e) {
                setError(e.message || "Failed to load station data.");
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [stationId, user, token]);

    // Helpers
    const formatDate = (date) => date.toISOString().split('T')[0];
    const formatTime = (date) => {
        if (!date) return null;
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
    };

    // Actions
    const handleDateChange = (event, selectedDate) => {
        if (selectedDate) setTimeSlot(prev => ({ ...prev, date: selectedDate }));
    };

    const handleStartTimeChange = (event, selectedTime) => {
        if (selectedTime) setTimeSlot(prev => ({ ...prev, startTime: selectedTime }));
    };

    const handleEndTimeChange = (event, selectedTime) => {
        if (selectedTime) setTimeSlot(prev => ({ ...prev, endTime: selectedTime }));
    };

    const handleBaySelection = (index) => {
        setSelectedBay(index);
    };

    const submitReservation = async () => {
        if (selectedBay === null || selectedBay === undefined) {
            setModalMessage("Please select a charger bay.");
            setErrorModalVisible(true);
            return;
        }
        if (!timeSlot.startTime || !timeSlot.endTime) {
            setModalMessage("Please select start and end times.");
            setErrorModalVisible(true);
            return;
        }

        setIsSubmitting(true);

        try {
            const actualChargerId = stationData.chargers[selectedBay].id; 
            const payload = {
                charger_id: actualChargerId,
                date: formatDate(timeSlot.date),
                start_time: formatTime(timeSlot.startTime),
                end_time: formatTime(timeSlot.endTime),
            };

            const response = await apiClient.post('/reservations', payload);

            if (response.status === 201) {
                setModalVisible(true);
            }

        } catch (e) {
            console.error("Reservation failed", e);
            const errorMessage = e.response?.data?.message || "Could not complete reservation.";
            setModalMessage(errorMessage);
            setErrorModalVisible(true);
        } finally {
            setIsSubmitting(false);
        }
    };

    const closeModal = () => {
        setModalVisible(false);
        router.back();
    };

    const closeErrorModal = () => {
        setErrorModalVisible(false);
    };

    return {
        // Data
        user,
        token,
        stationData,
        timeSlot,
        selectedBay,
        bays: stationData?.chargers || [],
        today: new Date(),
        
        // UI State
        isLoading,
        isSubmitting,
        error,

        // Modal State
        modalVisible,
        setModalVisible,
        errorModalVisible,
        modalMessage,
        
        // Functions
        handleDateChange,
        handleStartTimeChange,
        handleEndTimeChange,
        handleBaySelection,
        submitReservation,
        closeModal,
        closeErrorModal
    };
};