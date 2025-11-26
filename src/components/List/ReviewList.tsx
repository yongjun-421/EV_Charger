import React from 'react';
import { View, Text, Image } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

const ReviewList = ({ reviews }) => {

  if (!reviews || reviews.length === 0) {
    return (
      <View className="w-80 bg-gray-50 rounded-xl p-8 flex justify-center items-center border border-gray-200 mr-4">
        <MaterialIcons name="rate-review" size={40} color="#9CA3AF" />
        <Text className="text-gray-500 font-semibold mt-2">No reviews yet.</Text>
      </View>
    );
  }

  return (
    <View className="flex-row"> 
      {reviews.map((review, i) => (
        <View 
          key={`review-${i}`} 
          className='w-80 bg-[#F5F5F5] rounded-xl shadow-xl p-4 border border-gray-300 mr-4'
        >
          <View className='flex flex-row mb-2'>
            <View className='mr-3'>
              <Image
                source={{ uri: review.member?.avatar_url || 'https://picsum.photos/250?image=10' }}
                className="w-11 h-11 rounded-full" 
              />
            </View>
            <View className='flex flex-col justify-center'>
              <View className='flex flex-row'>
                {[0, 1, 2, 3, 4].map((starIndex) => (
                  <MaterialIcons
                    key={`star-${starIndex}`}
                    name="star"
                    size={20}
                    color={starIndex < review.rating ? '#FFB300' : '#D9D9D9'}
                  />
                ))}
              </View>
              <Text className='font-semibold text-gray-800 mt-1'>
                {review.member?.full_name || "Anonymous"}
              </Text>
            </View>
          </View>
          
          <View className='bg-[#E0E0E0] flex p-3 rounded-lg mt-1'>
            <Text className='italic text-gray-700 leading-5' numberOfLines={3}>
               "{review.comment || "No comment from this user."}"
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
};

export default ReviewList;