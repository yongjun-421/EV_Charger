// viewModels/ReservationDetailViewModel.js
import { useState } from 'react';
import { today, minTime, maxTime } from '../models/ReservationModel';

export const useReservationDetailViewModel = () => {
  const [timeSlot, setTimeSlot] = useState({
    date: new Date(),
    startTime: null,
    endTime: null,
  });
  
  const [modalVisible, setModalVisible] = useState(false);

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

  const openModal = () => {
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
  };

  const handleUpdate = () => {
    // Logic for updating the reservation
    alert('Update Logic Triggered!');
  };

  const handleCancelReservation = () => {
    // Logic for canceling the reservation
    // This could be called from inside the modal
    alert('Cancel Reservation Logic Triggered!');
    closeModal();
  };

  return {
    timeSlot,
    today,
    minTime,
    maxTime,
    modalVisible,
    handleDateChange,
    handleStartTimeChange,
    handleEndTimeChange,
    handleUpdate,
    openModal,
    closeModal,
    handleCancelReservation,
  };
};