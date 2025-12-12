import React, { useState } from 'react';
import { View, Text, Modal, TextInput, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Button from '../Button';
import Dropdown from '../Dropdown';

const placeholder=[
  "Charger is not working or faulty",
  "Charging is slower than expected",
  "Payment terminal is broken",
  "Station is physically damaged",
  "Charging spot is blocked by another vehicle",
  "Station location on the map is incorrect",
  "App crashed or froze",
  "Cannot log in or access my account",
  "Search or filter results are wrong",
  "Station shows as 'Available' but is in use",
  "Incorrect billing or payment error",
  "The app is difficult to use or understand",
  "Pricing information is confusing",
  "A specific feature is missing or could be better"
], 
feedbackPlaceholder=[
    "Bug Report",
  "Station Issue",
  "Payment Issue",
  "Data Inaccuracy",
  "Usability Feedback",
  "Feature Request",
  "Performance Feedback",
  "Safety Concern",
  "Account Issue"
];

const ReportModal = ({ showModal, closeModal, action, isReport = true }) => {
    const [description, setDescription] = useState('');
    const [selectedOption, setSelectedOption] = useState(null);
    const text = isReport ? "Report an Issue" : "Submit Feedback";
    const color = isReport ? "bg-[#FFB300]" : "bg-[#4CAF50]";
    const data = isReport ? placeholder.map((item, index) => ({ label: item, value: index.toString() })) :
        feedbackPlaceholder.map((item, index) => ({ label: item, value: index.toString() }));

    const handleSubmit = () => {
        action({ selectedOption, description } );
        setDescription('');
        setSelectedOption(null);
    }
    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={showModal}
            onRequestClose={() => closeModal()}>
            <View className='flex-1 justify-center items-center m-8'>
                <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 m-4 border border-gray-300'>
                    <View className='flex ml-auto '>
                        <Pressable onPress={() => closeModal(false)}>
                            <MaterialIcons name="close" size={24} color="rgba(0,0,0,0.5)" />
                        </Pressable>
                    </View>
                    <Text className='font-semibold mb-2 text-xl'>{text}</Text>
                    <Dropdown data={data} setSelectedOption={setSelectedOption}/>
                    <Text className='font-semibold mb-2 text-xl mt-4'>Description (Optional)</Text>
                    <TextInput
                        editable
                        multiline
                        numberOfLines={4}
                        maxLength={40}
                        onChangeText={text => setDescription(text)}
                        value={description}
                        textAlignVertical="top"
                        className='mb-2 border rounded-lg border-black/30 h-32'
                    />
                    <View className='flex justify-center items-center'>
                        <Button title="Submit" onPress={() => handleSubmit()} className={`w-[48%] rounded-lg ${color}`} />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

export default ReportModal;