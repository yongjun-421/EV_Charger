import React, { useState } from 'react';
import { View, Text, Modal, TextInput, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Button from '../Button';
import Dropdown from '../Dropdown';

const ReportModal = ({ showModal, closeModal }) => {
    const [reportText, setReportText] = useState('');
    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={showModal}
            onRequestClose={() => closeModal()}>
            <View className='flex-1 justify-center items-center m-8'>
                <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 m-4 border border-gray-300'>
                    <View className='flex ml-auto '>
                        <Pressable onPress={() => closeModal()}>
                            <MaterialIcons name="close" size={24} color="rgba(0,0,0,0.5)" />
                        </Pressable>
                    </View>
                    <Text className='font-semibold mb-2 text-xl'>Select a Problem</Text>
                    <Dropdown />
                    <Text className='font-semibold mb-2 text-xl mt-4'>Description (Optional)</Text>
                    <TextInput
                        editable
                        multiline
                        numberOfLines={4}
                        maxLength={40}
                        onChangeText={text => setReportText(text)}
                        value={reportText}
                        className='mb-2 border rounded-lg border-black/30 h-32'
                    />
                    <View className='flex justify-center items-center'>
                        <Button title="Report" onPress={() => closeModal()} className='w-[48%] rounded-lg bg-[#FFB300] ' />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

export default ReportModal;