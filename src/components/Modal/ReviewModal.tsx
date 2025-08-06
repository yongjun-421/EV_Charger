import React, { useState } from 'react';
import { router } from 'expo-router';
import { View, Text, TouchableOpacity, Alert, Modal, TextInput, Pressable } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Button from '../Button';

const ReviewModal = ({ showModal, closeModal }) => {
    const [reviewText, setReviewText] = useState('');
    const [starRating, setStarRating] = useState(1);

    const submitReview = () => {
        setReviewText('');
        setStarRating(1);
        closeModal();
    };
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
                    <View className='flex items-center '>
                        <Text className='font-semibold mb-2 text-2xl'>Rate Your Experience</Text>
                    </View>
                    <View className='flex flex-row justify-center mb-4'>
                        {Array.from({ length: 5 }).map((_, index) => (
                            <TouchableOpacity key={index} onPress={() => setStarRating(index + 1)}>
                                <MaterialIcons name={starRating > index ? 'star' : 'star-outline'} size={32} color={starRating > index ? '#FFB300' : 'rgba(0,0,0,0.5)'} className='mx-2' />
                            </TouchableOpacity>
                        ))}
                    </View>
                    <TextInput
                        editable
                        multiline
                        numberOfLines={4}
                        maxLength={40}
                        onChangeText={text => setReviewText(text)}
                        value={reviewText}
                        placeholder='Write your comment here...'
                        className='mb-2 border rounded-lg border-black/30 h-32'
                    />
                    <View className='flex justify-center items-center'>
                        <Button title="Submit" onPress={submitReview} className='w-[48%] rounded-lg bg-[#81C784] ' />
                    </View>
                </View>
            </View>
        </Modal>
    );
};

export default ReviewModal;