import { useState } from 'react';
import { View, Text, Image, TouchableOpacity, Pressable, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import Button from '~/components/Button';
import { useReserveViewModel } from '../../src/viewModels/ReservationViewModel';
import { stationInfo } from '../../src/models/ReservationModel';
import PopUpModal from '~/components/Modal/PopUpModal';

const Reserve = () => {
    const {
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
    } = useReserveViewModel();

    // UI state for showing/hiding pickers is still handled in the View as it's purely a UI concern
    const [showPicker, setShowPicker] = useState(false);
    const [showStartTime, setShowStartTime] = useState(false);
    const [showEndTime, setShowEndTime] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const closeModal = () => {
        setModalVisible(false);
    }
    return (
        <View className='flex-1 items-center p-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                <View className='flex-row justify-between mb-2'>
                    <View className='flex-col w-[70%]'>
                        <Text className='font-semibold text-xl'>{stationInfo.name}</Text>
                        <Text className=''>{stationInfo.address}</Text>

                    </View>
                    <Image
                        source={{ uri: stationInfo.image }}
                        className='rounded-lg w-[30%] h-full' />
                </View>
            </View>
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
                        <Text className='text-[#4CAF50] font-semibold text-xl'>{timeSlot.date.toDateString()}</Text>
                    </TouchableOpacity>
                </View>
            </View>
            <View className="h-px bg-gray-300 my-4 w-full" />
            <View className='flex flex-row w-full mb-4'>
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
                                minimumDate={minTime}
                                maximumDate={maxTime}
                            />
                        )}
                        <TouchableOpacity onPress={() => setShowStartTime(true)}>
                            <Text className='text-[#4CAF50] font-semibold text-xl'>{timeSlot.startTime?.toLocaleTimeString() || '--:--'}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
                <View className="w-px bg-gray-300 mx-4 h-full" />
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
                                minimumDate={minTime}
                                maximumDate={maxTime}
                            />
                        )}
                        <TouchableOpacity onPress={() => setShowEndTime(true)}>
                            <Text className='text-[#4CAF50] font-semibold text-xl'>{timeSlot.endTime?.toLocaleTimeString() || '--:--'}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
            <View className='w-full mb-2'>
                <Text className='text-2xl font-semibold'>Select Connector</Text>
            </View>
            {bays.map((bay, i) => (
                <Pressable key={bay.id} onPress={() => handleBaySelection(i)}>
                    <View className={`w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border ${selectedBay === i ? 'border-[#4CAF50]' : 'border-gray-300'}`}>
                        <View className='flex flex-row '>
                            <View className='w-[13%] flex justify-center '>
                                <MaterialIcons name="cable" size={30} color="#000" />
                            </View>
                            <View className='w-[87%] flex flex-col '>
                                <View className='flex flex-row justify-between '>
                                    <Text className='font-semibold'>{bay.type}</Text>
                                </View>
                                <View className='flex flex-row justify-between'>
                                    <Text>Bay {i + 1}</Text>
                                    <Text>{bay.watt} max</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                </Pressable>
            ))}
            <Button title="Reserve" onPress={() => setModalVisible(true)} className='w-[48%] rounded-lg bg-[#81C784] mt-auto' />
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
        </View>
    );
};

export default Reserve;
