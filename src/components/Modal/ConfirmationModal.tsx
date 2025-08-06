import React, { useState } from 'react';
import { router } from 'expo-router';
import { View, Text, Alert, Modal, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Icon from 'react-native-vector-icons/FontAwesome';
import Button from '../Button';

const ConfirmationModal = ({ showModal, closeModal }) => {
    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={showModal}
            onRequestClose={() => {
                Alert.alert('Modal has been closed.');
                closeModal();
            }}>
            <View className='flex-1 justify-center items-center m-8'>
                <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 m-4 border border-gray-300'>
                    <View className='flex ml-auto '>
                        <Pressable onPress={() => closeModal()}>
                            <MaterialIcons name="close" size={24} color="rgba(0,0,0,0.5)" />
                        </Pressable>
                    </View>
                    <View className='flex justify-center items-center'>
                        <Icon name="question-circle" size={128} color="#FFB300" className='mt-14' />
                        <Text className='font-semibold mb-2 text-2xl text-[#FFB300]'>Cancel Reservation?</Text>
                        <Text className=' mb-2 text-sm'>Are you sure to cancel this reservation?</Text>
                        <Button title="Cancel Reservation" onPress={() => closeModal()} className='w-[60%] mt-16 rounded-lg bg-[#F44336] ' />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

export default ConfirmationModal;