import { useState } from 'react';
import { initialBays, initialTimeSlot, today, minTime, maxTime } from '../models/ReservationModel';

export const useReserveViewModel = () => {
    const [timeSlot, setTimeSlot] = useState(initialTimeSlot);
    const [selectedBay, setSelectedBay] = useState(null);
    const [bays, setBays] = useState(initialBays);

    const handleDateChange = (event, selectedDate) => {
        if (event.type === 'set' && selectedDate) {
            setTimeSlot(prev => ({ ...prev, date: selectedDate }));
        }
    };

    const handleStartTimeChange = (event, selectedTime) => {
        if (event.type === 'set' && selectedTime) {
            setTimeSlot(prev => ({ ...prev, startTime: selectedTime }));
        }
    };

    const handleEndTimeChange = (event, selectedTime) => {
        if (event.type === 'set' && selectedTime) {
            setTimeSlot(prev => ({ ...prev, endTime: selectedTime }));
        }
    };

    const handleBaySelection = (bayIndex) => {
        setSelectedBay(bayIndex);
    };

    const handleReserve = () => {
        // Implement reservation logic here
        alert('Reservation Logic Triggered!');
    };

    return {
        timeSlot,
        selectedBay,
        bays,
        today,
        minTime,
        maxTime,
        handleDateChange,
        handleStartTimeChange,
        handleEndTimeChange,
        handleBaySelection,
        handleReserve,
    };
};