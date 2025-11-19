import { use, useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, Pressable, Platform, ActivityIndicator, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import Button from '~/components/Button';
import { useReserveViewModel } from '../../src/viewModels/ReservationViewModel';
import PopUpModal from '~/components/Modal/PopUpModal';
import { useLocalSearchParams, useRouter } from 'expo-router'; // Added useRouter
import apiClient from '~/api/client';

const Reserve = () => {
    const { stationId } = useLocalSearchParams();
    const router = useRouter();

    // View Model Hook
    const {
        timeSlot,
        selectedBay, // This is likely an index (0, 1, 2...)
        bays,
        today,
        minTime,
        maxTime,
        handleDateChange,
        handleStartTimeChange,
        handleEndTimeChange,
        handleBaySelection,
    } = useReserveViewModel();

    // UI State
    const [showPicker, setShowPicker] = useState(false);
    const [showStartTime, setShowStartTime] = useState(false);
    const [showEndTime, setShowEndTime] = useState(false);
    
    // Data Fetching State
    const [stationData, setStationData] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    // Reservation Submission State
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);

    // Fetch Station Data
    useEffect(() => {
        if (!stationId) return;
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
    }, [stationId]);

    // --- HELPER: Format Date Objects ---
    const formatDate = (date) => {
        // Returns YYYY-MM-DD
        return date.toISOString().split('T')[0];
    };

    const formatTime = (date) => {
        // Returns HH:mm
        if(!date) return null;
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${hours}:${minutes}`;
    };

    // --- API ACTION: Submit Reservation ---
    const submitReservation = async () => {
        // 1. Validation
        if (selectedBay === null || selectedBay === undefined) {
            Alert.alert("Selection Required", "Please select a charger bay.");
            return;
        }
        if (!timeSlot.startTime || !timeSlot.endTime) {
            Alert.alert("Time Required", "Please select start and end times.");
            return;
        }

        setIsSubmitting(true);

        try {
            // 2. Prepare Payload
            // Access the actual ID from the stationData using the selectedBay index
            const actualChargerId = stationData.chargers[selectedBay].id; 

            const payload = {
                charger_id: actualChargerId,
                date: formatDate(timeSlot.date),
                start_time: formatTime(timeSlot.startTime),
                end_time: formatTime(timeSlot.endTime),
            };

            console.log("Sending payload:", payload);

            // 3. Send Request
            const response = await apiClient.post('/reservations', payload);

            if (response.status === 201) {
                setModalVisible(true); // Show success modal
            }

        } catch (e) {
            console.error("Reservation failed", e);
            const errorMessage = e.response?.data?.message || "Could not complete reservation.";
            Alert.alert("Error", errorMessage);
        } finally {
            setIsSubmitting(false);
        }
    };

    const closeModal = () => {
        setModalVisible(false);
        router.back();
    }

    if (isLoading) {
        return (
            <View className='flex-1 justify-center items-center'>
                <ActivityIndicator size="large" />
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

    // Wait for data before rendering main UI
    if (!stationData) return null;

    return (
        <View className='flex-1 items-center p-4'>
            {/* Station Header Info */}
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
                <View className='flex-row justify-between mb-2'>
                    <View className='flex-col w-[70%]'>
                        <Text className='font-semibold text-xl'>{stationData.name}</Text>
                        <Text className=''>{stationData.address}</Text>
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
                                {timeSlot.startTime?.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) || '--:--'}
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
                                {timeSlot.endTime?.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) || '--:--'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* Charger Selection */}
            <View className='w-full mb-2'>
                <Text className='text-2xl font-semibold'>Select Connector</Text>
            </View>
            
            {/* Check if stationData exists before mapping */}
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
            <Button 
                title={isSubmitting ? "Reserving..." : "Reserve"}
                disabled={isSubmitting}
                onPress={submitReservation} // Updated to call API function
                className={`w-[48%] rounded-lg mt-auto ${isSubmitting ? 'bg-gray-400' : 'bg-[#81C784]'}`} 
            />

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
        </View>
    );
};

export default Reserve;