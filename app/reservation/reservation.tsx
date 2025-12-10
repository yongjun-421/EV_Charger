import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, Pressable, Platform, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import Button from '~/components/Button';
import PopUpModal from '~/components/Modal/PopUpModal';
// Import VM
import { useReserveViewModel } from '../../src/viewModels/ReservationViewModel';

const Reserve = () => {
    const {
        user,
        token,
        stationData,
        timeSlot,
        selectedBay,
        today,
        isLoading,
        isSubmitting,
        error,
        modalVisible,
        errorModalVisible,
        modalMessage,
        handleDateChange,
        handleStartTimeChange,
        handleEndTimeChange,
        handleBaySelection,
        submitReservation,
        closeModal,
        closeErrorModal
    } = useReserveViewModel();

    // 2. Local UI state for pickers (presentation only)
    const [showPicker, setShowPicker] = useState(false);
    const [showStartTime, setShowStartTime] = useState(false);
    const [showEndTime, setShowEndTime] = useState(false);

    if (isLoading) {
        return (
            <View className='flex-1 justify-center items-center'>
                <ActivityIndicator size="large" color="#4CAF50" />
                <Text>Loading station data...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View className='flex-1 justify-center items-center'>
                <Text className="text-red-500">{error}</Text>
            </View>
        );
    }

    if (!stationData) return null;

    return (
        <View className='flex-1 items-center p-4'>
            {/* Station Header Info */}
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
                <View className='flex-row justify-between mb-2'>
                    <View className='flex-col w-[70%]'>
                        <Text className='font-semibold text-xl'>{stationData.name}</Text>
                        <Text className='text-gray-500 text-sm mt-1'>{stationData.address}</Text>
                    </View>
                    {stationData.picture && (
                        <Image
                            source={{ uri: stationData.picture }}
                            className='rounded-lg w-[30%] h-full'
                        />
                    )}
                </View>
            </View>

            {/* Date Picker Section */}
            <View className='flex flex-row justify-start items-start w-full'>
                <View className='mr-2'>
                    <MaterialIcons name="date-range" size={40} color="#000" />
                </View>
                <View className='flex flex-col'>
                    <Text>Date</Text>
                    {showPicker && (
                        <DateTimePicker
                            value={timeSlot.date}
                            mode="date"
                            display="default"
                            onChange={(event, selectedDate) => {
                                handleDateChange(event, selectedDate);
                                if (Platform.OS === 'android') setShowPicker(false);
                            }}
                            minimumDate={today}
                        />
                    )}
                    <TouchableOpacity onPress={() => setShowPicker(true)}>
                        <Text className='text-[#4CAF50] font-semibold text-xl'>
                            {timeSlot.date.toDateString()}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View className="h-px bg-gray-300 my-4 w-full" />

            {/* Time Pickers Section */}
            <View className='flex flex-row w-full mb-4'>
                {/* Start Time */}
                <View className='flex flex-row w-[47%]'>
                    <View className='mr-2'>
                        <MaterialIcons name="schedule" size={40} color="#00" />
                    </View>
                    <View className='flex flex-col'>
                        <Text>Start Time</Text>
                        {showStartTime && (
                            <DateTimePicker
                                value={timeSlot.startTime || new Date()}
                                mode="time"
                                display="default"
                                onChange={(event, selectedTime) => {
                                    handleStartTimeChange(event, selectedTime);
                                    if (Platform.OS === 'android') setShowStartTime(false);
                                }}
                            />
                        )}
                        <TouchableOpacity onPress={() => setShowStartTime(true)}>
                            <Text className='text-[#4CAF50] font-semibold text-xl'>
                                {timeSlot.startTime?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '--:--'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <View className="w-px bg-gray-300 mx-4 h-full" />

                {/* End Time */}
                <View className='flex flex-row'>
                    <View className='mr-2'>
                        <MaterialIcons name="schedule" size={40} color="#000" />
                    </View>
                    <View className='flex flex-col w-[48%]'>
                        <Text>End Time</Text>
                        {showEndTime && (
                            <DateTimePicker
                                value={timeSlot.endTime || new Date()}
                                mode="time"
                                display="default"
                                onChange={(event, selectedTime) => {
                                    handleEndTimeChange(event, selectedTime);
                                    if (Platform.OS === 'android') setShowEndTime(false);
                                }}
                            />
                        )}
                        <TouchableOpacity onPress={() => setShowEndTime(true)}>
                            <Text className='text-[#4CAF50] font-semibold text-xl'>
                                {timeSlot.endTime?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) || '--:--'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* Charger Selection */}
            <View className='w-full mb-2'>
                <Text className='text-2xl font-semibold'>Select Connector</Text>
            </View>

            {stationData.chargers && stationData.chargers.map((bay, i) => (
                <Pressable key={bay.id} onPress={() => handleBaySelection(i)}>
                    <View className={`w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border ${selectedBay === i ? 'border-[#4CAF50] bg-green-50' : 'border-gray-300'}`}>
                        <View className='flex flex-row '>
                            <View className='w-[13%] flex justify-center '>
                                <MaterialIcons name="cable" size={30} color={selectedBay === i ? "#4CAF50" : "#000"} />
                            </View>
                            <View className='w-[87%] flex flex-col '>
                                <View className='flex flex-row justify-between '>
                                    <Text className='font-semibold'>{bay.connector_type}</Text>
                                </View>
                                <View className='flex flex-row justify-between'>
                                    <Text>Bay {i + 1}</Text>
                                    <Text>{bay.power_output}W | RM {bay.fee} / kWh</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                </Pressable>
            ))}

            {/* Reserve Button */}
            <TouchableOpacity
                onPress={submitReservation}
                disabled={isSubmitting}
                className={`w-[48%] rounded-lg mt-auto items-center justify-center py-3 ${isSubmitting ? 'bg-gray-400' : 'bg-[#81C784]'
                    }`}
            >
                {isSubmitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                ) : (
                    <Text className="text-white font-semibold">Reserve</Text>
                )}
            </TouchableOpacity>

            {/* Success Modal */}
            <PopUpModal
                showModal={modalVisible}
                closeModal={closeModal}
                action={closeModal}
                header="Reservation Successful"
                text="Your reservation has been successfully made."
                buttonText="Close"
                buttonColor="#4CAF50"
                icon="check-circle"
                color="#4CAF50"
            />

            {/* Error Modal */}
            <PopUpModal
                showModal={errorModalVisible}
                closeModal={closeErrorModal}
                action={closeErrorModal}
                header="Error"
                text={modalMessage}
                buttonText="OK"
                buttonColor="#F44336"
                icon="error-outline"
                color="#F44336"
            />
        </View>
    );
};

export default Reserve;