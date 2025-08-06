import { View, Text, Dimensions, ScrollView, Image, TouchableOpacity, Alert, Modal, TextInput, Pressable } from 'react-native';
import { router } from 'expo-router';
import React, { useState } from 'react';
import Icon from 'react-native-vector-icons/FontAwesome';
import Button from '../../src/components/Button';
import { MaterialIcons, MaterialCommunityIcons  } from '@expo/vector-icons';
import ReportModal from '~/components/Modal/ReportModal';
import {reviews} from '~/models/ReviewModel';
import {bays} from '~/models/ChargerModel'; 
import {stationInfo} from '~/models/StationInfo';
const screenWidth = Dimensions.get('window').width;

const Station = () => {
    const [modalVisibile, setModalVisible] = useState(false);
    const closeModal = () => {
      setModalVisible(false);
    }

  const [isFavorited, setIsFavorited] = useState(false);
  const toggleFavorite = () => {
    setIsFavorited(prev => !prev);
  };

  return (
    <>
      <View className='flex-1'>
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 80, }} >
          <View className='mt-14 relative'>
            <TouchableOpacity className='absolute top-1 left-1 z-10 m-4' onPress={() => router.push({ pathname: "/" })}>
              <View className='border border-white/30 rounded-full w-11 h-11 bg-white/30 justify-center items-center'>
                <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" className="absolute top-2 left-2 z-10" />
              </View>
            </TouchableOpacity>
            <Image source={{ uri: stationInfo.image }}
            className='w-full h-52'
              style={{ width: screenWidth, height: 200 }} />
          </View>
          <View className='flex-1 mx-4 mt-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300 '>
              <Text className='font-semibold text-2xl '>{stationInfo.name}</Text>
              <Text className='mb-2'>{stationInfo.address}</Text>
              <View className='flex flex-row justify-between mx-10 mt-auto'>
                <TouchableOpacity>
                  <Icon name="location-arrow" size={40} color="#4CAF50" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.push({ pathname: "/../reservation/reservation" })}>
                  <Icon name="calendar-check-o" size={40} color="#4CAF50" />
                </TouchableOpacity>
                {(isFavorited) ?
                  <TouchableOpacity onPress={toggleFavorite}>
                    <Icon name="heart" size={40} color="#4CAF50" />
                  </TouchableOpacity>
                  :
                  <TouchableOpacity onPress={toggleFavorite}>
                    <Icon name="heart-o" size={40} color="#4CAF50" />
                  </TouchableOpacity>
                }
              </View>
            </View>


            <View className='mb-2'><Text className='text-2xl font-semibold'>Connector</Text></View>
            {bays.map((bay, i) => (
              <View key={`charger-${i}`} className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                <View className='flex flex-row '>
                        <View className='w-[13%] flex justify-center '>
                            <MaterialIcons name="cable" size={30} color="#000"/>
                        </View>
                        <View className='w-[87%] flex flex-col '>
                    <View className='flex flex-row justify-between '>
                      <Text className='font-semibold'>{bay.type}</Text>
                      <Text className={`ml-auto font-semibold
                          ${bay.status === 'Available' ? 'text-[#4CAF50]'
                          : bay.status === 'Occupied' ? 'text-[#FFB300]' : 'text-[#F44336]'}`}>
                        {bay.status}
                      </Text>
                    </View>
                    <View className='flex flex-row justify-between'>
                      <Text>Bay {i + 1}</Text>
                      <Text>{bay.watt} max</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>
          <View className='mx-4'><Text className='text-2xl font-semibold'>Review</Text></View>
          <ScrollView horizontal={true} showsHorizontalScrollIndicator={false} className='flex-1 p-4'>
            {reviews.map((review, i) => (
              <View key={`review-${i}`} className='w-80 bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300 mr-2'>
                <View className='flex flex-row mb-2'>
                  <View className='mr-2'>
                    <Image
                      source={{ uri: 'https://picsum.photos/250?image=10' }}
                      className="w-11 h-11 rounded-full" />
                  </View>
                  <View className='flex flex-col'>
                    <View className='flex flex-row'>
                      {[1, 2, 3, 4, 5].map(i => (
                        
                        <MaterialCommunityIcons
                          key={`star-${i}`}
                          name="star"
                          size={24}
                          color={i < review.rating ? '#FFB300' : '#D9D9D9'}
                        />
                      ))}
                    </View>
                    <Text>{review.name}</Text>
                  </View>
                </View>
                <View className='bg-[#D9D9D9] flex p-2 rounded-lg'>
                  <Text className='italic'>"{review.comment}"</Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <View className='mx-4 mb-4'>
            <ReportModal showModal={modalVisibile} closeModal={closeModal}/>

            <View className='w-full flex-row justify-center gap-4'>
              <Button title="Report a Problem" onPress={() => setModalVisible(true)} className='w-[48%] rounded-lg bg-[#FFB300]' />
              <Button title="Live Chat" onPress={() => router.push({ pathname: '/live_chat' })} className='w-[48%] rounded-lg bg-[#FFB300]' />
            </View>
          </View>
        </ScrollView>
      </View>
    </>
  );
}


export default Station;

