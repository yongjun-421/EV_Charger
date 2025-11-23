import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert, Modal, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Button from '../Button'; 
import apiClient from '~/api/client';

const ReviewModal = ({ showModal, closeModal, stationId }) => {
    const [reviewText, setReviewText] = useState('');
    const [starRating, setStarRating] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const submitReview = async () => {
        if (!reviewText.trim()) {
            Alert.alert('Required', 'Please write a comment before submitting.');
            return;
        }

        setIsSubmitting(true);

        try {
            // Make the POST request
            const response = await apiClient.post('/reviews', {
                rating: starRating,
                comment: reviewText,
                station_id: stationId ?? 1
            });

            // Success Handling
            Alert.alert('Success', 'Thank you for your review!');
            
            // Reset Form
            setReviewText('');
            setStarRating(1);
            closeModal();

        } catch (error) {
            console.error("Review Error:", error);
            // Handle validation errors from Laravel (422)
            if (error.response && error.response.status === 422) {
                const message = Object.values(error.response.data.errors).flat().join('\n');
                Alert.alert('Validation Error', message);
            } else {
                Alert.alert('Error', 'Something went wrong. Please try again.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={showModal}
            onRequestClose={closeModal}
        >
            <View className='flex-1 justify-center items-center m-8'>
                <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 m-4 border border-gray-300'>
                    <View className='flex ml-auto'>
                        <Pressable onPress={closeModal} disabled={isSubmitting}>
                            <MaterialIcons name="close" size={24} color="rgba(0,0,0,0.5)" />
                        </Pressable>
                    </View>
                    <View className='flex items-center'>
                        <Text className='font-semibold mb-2 text-2xl'>Rate Your Experience</Text>
                    </View>

                    <View className='flex flex-row justify-center mb-4'>
                        {Array.from({ length: 5 }).map((_, index) => (
                            <TouchableOpacity 
                                key={index} 
                                onPress={() => setStarRating(index + 1)}
                                disabled={isSubmitting}
                            >
                                <MaterialIcons 
                                    name={starRating > index ? 'star' : 'star-outline'} 
                                    size={32} 
                                    color={starRating > index ? '#FFB300' : 'rgba(0,0,0,0.5)'} 
                                    className='mx-2' 
                                />
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Comment Input */}
                    <TextInput
                        editable={!isSubmitting}
                        multiline
                        numberOfLines={4}
                        maxLength={200} // Increased slightly
                        onChangeText={setReviewText}
                        value={reviewText}
                        placeholder='Write your comment here...'
                        textAlignVertical="top" // Ensures text starts at top
                        className='mb-4 border p-3 bg-white rounded-lg border-black/10 h-32'
                    />

                    {/* Submit Button with Loading State */}
                    <View className='flex justify-center items-center'>
                        {isSubmitting ? (
                            <ActivityIndicator size="large" color="#81C784" />
                        ) : (
                            <Button 
                                title="Submit" 
                                onPress={submitReview} 
                                className='w-[48%] rounded-lg bg-[#81C784]' 
                            />
                        )}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

export default ReviewModal;