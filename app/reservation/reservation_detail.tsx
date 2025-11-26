import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, TouchableOpacity, Pressable, Platform, ActivityIndicator, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import Button from '~/components/Button';
import PopUpModal from '~/components/Modal/PopUpModal';
import { useReservationDetailViewModel } from '~/viewModels/ReservationDetailViewModel';
import apiClient from '~/api/client';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';

const ReservationDetail = () => {
  const router = useRouter();
  const { reservationId } = useLocalSearchParams(); // 👈 Get ID only

  // State
  const [reservationData, setReservationData] = useState(null);
  const [isLoading, setIsLoading] = useState(true); // Start as true to prevent "null" errors
  const [isUpdating, setIsUpdating] = useState(false);

  // View Model
  const {
    timeSlot,
    today,
    minTime,
    maxTime,
    modalVisible,
    handleDateChange,
    handleStartTimeChange,
    handleEndTimeChange,
    openModal,
    closeModal,
  } = useReservationDetailViewModel();

  const [showPicker, setShowPicker] = useState(false);
  const [showStartTime, setShowStartTime] = useState(false);
  const [showEndTime, setShowEndTime] = useState(false);

  // --- HELPER: Time String to Date ---
  const createDateFromTimeString = (timeString) => {
    if (!timeString) return new Date();
    const [hours, minutes] = timeString.split(':');
    const date = new Date();
    date.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    return date;
  };

  // --- 1. FETCH DATA FUNCTION ---
  const fetchLatestData = async () => {
    if (!reservationId) return;

    try {
      setIsLoading(true);
      const response = await apiClient.get(`/reservations/detail/${reservationId}`);
      const data = response.data.data || response.data;

      setReservationData(data);

      // 👇 FIX: Pass { type: 'set' } instead of null
      const mockEvent = { type: 'set' };

      handleDateChange(mockEvent, new Date(data.date));
      handleStartTimeChange(mockEvent, createDateFromTimeString(data.start_time));
      handleEndTimeChange(mockEvent, createDateFromTimeString(data.end_time));

    } catch (error) {
      console.error("Fetch error:", error);
      Alert.alert("Error", "Failed to load reservation details.");
      router.back();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLatestData();
  }, [reservationId]);

  // Optional: Re-fetch when screen comes into focus (if you go back and forth)
  // useFocusEffect(useCallback(() => { fetchLatestData(); }, []));


  // --- 2. API ACTIONS ---
  const handleUpdateAPI = async () => {
    setIsUpdating(true);
    try {
      const payload = {
        date: timeSlot.date.toISOString().split('T')[0],
        start_time: timeSlot.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        end_time: timeSlot.endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
      };

      await apiClient.put(`/reservations/${reservationId}`, payload);

      Alert.alert("Success", "Reservation updated successfully");

      // Refresh data to confirm server saved it correctly
      await fetchLatestData();

    } catch (error) {
      console.error(error);
      Alert.alert("Update Failed", error.response?.data?.message || "Could not update.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancelAPI = async () => {
    closeModal();
    setIsUpdating(true);
    try {
      await apiClient.put(`/reservations/${reservationId}/cancel`);

      Alert.alert("Cancelled", "Reservation has been cancelled.", [
        { text: "OK", onPress: () => router.back() }
      ]);
    } catch (error) {
      // ... error handling
    } finally {
      setIsUpdating(false);
    }
  };

  // --- 3. LOADING GUARD (Fixes 'property of null' error) ---
  if (isLoading || !reservationData) {
    return (
      <View className="flex-1 justify-center items-center">
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text className="mt-2 text-gray-500">Loading details...</Text>
      </View>
    );
  }

  // Safe Access using Optional Chaining
  const station = reservationData.charger?.station || {};
  const charger = reservationData.charger || {};

  return (
    <View className='flex-1 items-center p-4'>

      {/* Station Info */}
      <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
        <View className='flex-row justify-between mb-2'>
          <View className='flex-col w-[70%]'>
            <Text className='font-semibold text-xl'>{station.name || "Loading..."}</Text>
            <Text className='text-gray-600'>{station.address}</Text>
            <Text className={`mt-2 font-bold ${reservationData.status === 'cancelled' ? 'text-red-500' : 'text-green-600'}`}>
              Status: <Text className='capitalize'>{reservationData.status}</Text>
            </Text>
          </View>
          {station.picture && (
            <Image source={{ uri: station.picture }} className='rounded-lg w-[30%] h-20' />
          )}
        </View>
      </View>

      {/* Date Picker */}
      <View className='flex flex-row justify-start items-start w-full'>
        <View className='mr-2'><MaterialIcons name="date-range" size={40} color="#000" /></View>
        <View className='flex flex-col'>
          <Text>Date</Text>
          {showPicker && (
            <DateTimePicker
              value={timeSlot.date}
              mode="date"
              onChange={(e, d) => { handleDateChange(e, d); if (Platform.OS === 'android') setShowPicker(false); }}
              minimumDate={today}
            />
          )}
          <TouchableOpacity onPress={() => setShowPicker(true)} disabled={reservationData.status === 'cancelled'}>
            <Text className='text-[#4CAF50] font-semibold text-xl'>{timeSlot.date.toDateString()}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View className="h-px bg-gray-300 my-4 w-full" />

      {/* Time Pickers (Simplified for brevity, logic remains same) */}
      <View className='flex flex-row w-full mb-4'>
        {/* Start Time */}
        <View className='flex flex-row w-[47%]'>
          <View className='mr-2'><MaterialIcons name="schedule" size={40} color="#00" /></View>
          <View className='flex flex-col'>
            <Text>Start Time</Text>
            {showStartTime && <DateTimePicker value={timeSlot.startTime || new Date()} mode="time" onChange={(e, t) => { handleStartTimeChange(e, t); if (Platform.OS === 'android') setShowStartTime(false) }} />}
            <TouchableOpacity onPress={() => setShowStartTime(true)} disabled={reservationData.status === 'cancelled'}>
              <Text className='text-[#4CAF50] font-semibold text-xl'>{timeSlot.startTime?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '--:--'}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View className="w-px bg-gray-300 mx-4 h-full" />
        {/* End Time */}
        <View className='flex flex-row w-[47%]'>
          <View className='mr-2'><MaterialIcons name="schedule" size={40} color="#00" /></View>
          <View className='flex flex-col'>
            <Text>End Time</Text>
            {showEndTime && <DateTimePicker value={timeSlot.endTime || new Date()} mode="time" onChange={(e, t) => { handleEndTimeChange(e, t); if (Platform.OS === 'android') setShowEndTime(false) }} />}
            <TouchableOpacity onPress={() => setShowEndTime(true)} disabled={reservationData.status === 'cancelled'}>
              <Text className='text-[#4CAF50] font-semibold text-xl'>{timeSlot.endTime?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '--:--'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Connector Details */}
      <View className='w-full mb-2'>
        <Text className='text-2xl font-semibold'>Selected Connector</Text>
      </View>
      <View className={`w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-[#4CAF50]`}>
        <View className='flex flex-row '>
          <View className='w-[13%] flex justify-center '><MaterialIcons name="cable" size={30} color="#000" /></View>
          <View className='w-[87%] flex flex-col '>
            <View className='flex flex-row justify-between '><Text className='font-semibold'>{charger.connector_type}</Text></View>
            <View className='flex flex-row justify-between'><Text>Bay {charger.id}</Text><Text>{charger.power_output}W max</Text></View>
          </View>
        </View>
      </View>

      {/* Buttons */}
      {reservationData.status !== 'cancelled' && (
        <>
          <Button
            title={isUpdating ? "Saving..." : "Update Reservation"}
            disabled={isUpdating}
            onPress={handleUpdateAPI}
            className='w-[90%] rounded-lg bg-[#81C784] mt-auto'
          />
          <Button title="Cancel Reservation" onPress={openModal} className='w-[90%] rounded-lg bg-[#F44336] mt-4' />
        </>
      )}

      <PopUpModal
        showModal={modalVisible}
        closeModal={closeModal}
        header="Cancel Reservation"
        text="Are you sure to cancel this reservation?"
        buttonText="Confirm Cancel"
        buttonColor="#F44336"
        action={handleCancelAPI}
      />

    </View>
  );
};

export default ReservationDetail;