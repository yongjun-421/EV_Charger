import { View, TextInput, Text, Image, TouchableOpacity, Pressable, Platform, Modal, Alert } from 'react-native';
import { useState } from 'react';
import Icon from 'react-native-vector-icons/FontAwesome';
import DateTimePicker from '@react-native-community/datetimepicker';
import Button from '~/components/Button';
import { MaterialIcons, MaterialCommunityIcons  } from '@expo/vector-icons';

const Reservation_Detail = () => {
    const bay = { id: 1, type: 'Type 2', status: 'Available', watt: '22kW' };
    const today = new Date();

    const minTime = new Date();
    minTime.setHours(9);
    minTime.setMinutes(0);

    const maxTime = new Date();
    maxTime.setHours(17);
    maxTime.setMinutes(0);
    const [timeSlot, setTimeSlot] = useState({
        date: new Date(),
        startTime: null,
        endTime: null
    });
    const [modalVisible, setModalVisible] = useState(false);
    const [showPicker, setShowPicker] = useState(false);
    const [showStartTime, setShowStartTime] = useState(false);
    const [showEndTime, setShowEndTime] = useState(false);
    const onChange = (event, selectedDate) => {
        if (event.type === 'set' && selectedDate) {
            setTimeSlot(prev => ({
                ...prev,
                date: selectedDate,
            }));
        }
        if (Platform.OS === 'android') {
            setShowPicker(false);
        }
    };
    const onChangeStartTime = (event, selectedTime) => {
        if (event.type === 'set' && selectedTime) {
            setTimeSlot(prev => ({
                ...prev,
                startTime: selectedTime,
            }));
        }
        if (Platform.OS === 'android') {
            setShowStartTime(false);
        }
    };
    const onChangeEndTime = (event, selectedTime) => {
        if (event.type === 'set' && selectedTime) {
            setTimeSlot(prev => ({
                ...prev,
                endTime: selectedTime,
            }));
        }
        if (Platform.OS === 'android') {
            setShowEndTime(false);
        }
    };
    const [selectedBay, setSelectedBay] = useState(null);

    return (
        <View className='flex-1 items-center p-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                <View className='flex-row justify-between mb-2'>
                    <View className='flex-col w-[70%]'>
                        <Text className='font-semibold text-xl'>TARUMT Parking Lot</Text>
                        <Text className=''>Bangunan Tan Sri Khaw Kai Boh (Block A), Jalan Genting Kelang, Setapak, 53300 Kuala Lumpur, Federal Territory of Kuala Lumpur</Text>

                    </View>
                    <Image
                        source={{ uri: 'https://picsum.photos/250?image=9' }}
                        className='rounded-lg w-[30%] h-full' />
                </View>
            </View>
            <View className='flex flex-row justify-start items-start w-full'>
                <View className='mr-2'>
                    <Icon name="calendar" size={40} color="#000" />
                </View>
                <View className='flex flex-col'>
                    <Text>Date</Text>
                    {showPicker && (
                        <DateTimePicker
                            value={timeSlot.date}
                            mode="date"
                            display="default"
                            onChange={onChange}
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
                        <Icon name="clock-o" size={40} color="#00" />
                    </View>
                    <View className='flex flex-col'>
                        <Text>Start Time</Text>
                        {showStartTime && (
                            <DateTimePicker
                                value={timeSlot.startTime || new Date()}
                                mode="time"
                                display="default"
                                onChange={onChangeStartTime}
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
                        <Icon name="clock-o" size={40} color="#000" />
                    </View>
                    <View className='flex flex-col w-[48%]'>
                        <Text>End Time</Text>
                        {showEndTime && (
                            <DateTimePicker
                                value={timeSlot.endTime || new Date()}
                                mode="time"
                                display="default"
                                onChange={onChangeEndTime}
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
            <Pressable key={bay.id}>
                <View className={`w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border  border-[#4CAF50]`}>
                    <View className='flex flex-row '>
                        <View className='w-[13%] flex justify-center '>
                            <MaterialIcons name="cable" size={30} color="#000"/>
                        </View>
                        <View className='w-[87%] flex flex-col '>
                            <View className='flex flex-row justify-between '>
                                <Text className='font-semibold'>{bay.type}</Text>
                            </View>
                            <View className='flex flex-row justify-between'>
                                <Text>Bay {bay.id}</Text>
                                <Text>{bay.watt} max</Text>
                            </View>
                        </View>
                    </View>
                </View>
            </Pressable>
            <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisible}
                onRequestClose={() => {
                    Alert.alert('Modal has been closed.');
                    setModalVisible(!modalVisible);
                }}>
                <View className='flex-1 justify-center items-center m-8'>
                    <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 m-4 border border-gray-300'>
                        <View className='flex ml-auto '>
                            <Pressable onPress={() => setModalVisible(false)}>
                                <MaterialIcons name="close" size={24} color="rgba(0,0,0,0.5)" />
                            </Pressable>
                        </View>
                        <View className='flex justify-center items-center'>
                            <Icon name="question-circle" size={128} color="#FFB300" className='mt-14' />
                            <Text className='font-semibold mb-2 text-2xl text-[#FFB300]'>Cancel Reservation?</Text>
                            <Text className=' mb-2 text-sm'>Are you sure to cancel this reservation?</Text>
                            <Button title="Cancel Reservation" onPress={() => setModalVisible(false)} className='w-[60%] mt-16 rounded-lg bg-[#F44336] ' />
                        </View>
                    </View>
                </View>
            </Modal>
            <Button title="Update" onPress={() => alert('Pressed!')} className='w-[70%] rounded-lg bg-[#81C784] mt-auto' />
            <Button title="Cancel Reservation" onPress={() => setModalVisible(true)} className='w-[70%] rounded-lg bg-[#F44336] mt-4' />
        </View>
    );
};

export default Reservation_Detail;
