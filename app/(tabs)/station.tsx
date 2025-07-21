import { View, Text, Dimensions, ScrollView, Image, TouchableOpacity, Alert, Modal,TextInput, Pressable } from 'react-native';
import {Link, router} from 'expo-router';
import React, { useState } from 'react';
import Icon from 'react-native-vector-icons/FontAwesome';
import Button from '../../src/components/Button';
import Dropdown from '../../src/components/Dropdown';

const screenHeight = Dimensions.get('window').height;
const screenWidth = Dimensions.get('window').width;


const Station = () => {

  var i = 3;

  const bays = [
    { type: 'Type 2', status: 'Available', watt: '22kW' },
    { type: 'Type 2', status: 'Occupied', watt: '11kW' },
    { type: 'Type 2', status: 'Reserved', watt: '10kW' },
  ];

  const reviews = [
    { name: 'Jason', comment: 'best', rating: 5 },
    { name: 'WAN', comment: 'great', rating: 4 },
    { name: 'Sooonn', comment: 'noice', rating: 2 },
  ];
  const [isFavorited, setIsFavorited] = useState(false); 

  const toggleFavorite = () => {
    setIsFavorited(prev => !prev); 
  };

  const [modalVisible, setModalVisible] = useState(false);
  const [value, onChangeText] = React.useState('');
  return (
    <>
      <View className='flex-1'>
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{  flexGrow: 1, paddingBottom: 80, }} >
          <View className='mt-14 relative'>
              <TouchableOpacity className='absolute top-1 left-1 z-10 m-4'>
                <View className='border border-white/30 rounded-full w-11 h-11 bg-white/30 justify-center items-center'>
                  <Icon name="arrow-left" size={24} color="#F5F5F5" className="absolute top-2 left-2 z-10"/>
                </View>
              </TouchableOpacity>
              <Image source={{ uri: 'https://picsum.photos/250?image=10' }}
                  style={{ width: screenWidth, height: 200 }} />
          </View>
          <View className='flex-1 p-4 '>
              <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300 '>
                  <Text className='font-semibold text-2xl '>Tarumt Parking Lot</Text>
                  <Text className='mb-2'>[Address]</Text>
                  <View className='flex flex-row justify-between mx-10 mt-auto'>
                    <TouchableOpacity>
                      <Icon name="location-arrow" size={40} color="#4CAF50" />
                    </TouchableOpacity>
                      <TouchableOpacity onPress={() => router.push({pathname:"/../reservations"})}>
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
              <View key={i} className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                  <View className='flex flex-row '>
                    <View className='w-[10%] flex justify-center '>
                      <Icon name="heart-o" size={24} color="#000"/>
                    </View>
                    <View className='w-[90%] flex flex-col '>
                      <View className='flex flex-row justify-between '>
                        <Text className='font-semibold'>{bay.type}</Text>
                        <Text className={`ml-auto font-semibold 
                          ${bay.status === 'Available' ? 'text-[#4CAF50]' 
                          : bay.status === 'Occupied'  ? 'text-[#FFB300]' : 'text-[#F44336]'}`}>
                          {bay.status}
                        </Text>
                      </View>
                      <View className='flex flex-row justify-between'>
                        <Text>Bay {i+1}</Text>
                        <Text>{bay.watt} max</Text>
                      </View>
                    </View>
                  </View>
              </View>
              ))}

              <View className='mb-2'><Text className='text-2xl font-semibold'>Review</Text></View>
              <ScrollView horizontal={true} showsHorizontalScrollIndicator={false} className='flex-1'>
                {reviews.map((review, i) => (
                <View key={i} className='w-80 bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300 mr-2'>
                    <View className='flex flex-row mb-2'>
                      <View className='mr-2'>
                        <Image 
                            source={{ uri: 'https://picsum.photos/250?image=10' }}
                            className="w-11 h-11 rounded-full" />
                      </View>
                      <View className='flex flex-col'>
                        <View className='flex flex-row'>
                          {[1, 2, 3, 4, 5].map(i => (
                            <Icon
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
                          <Icon name="close" size={24} color="rgba(0,0,0,0.5)" />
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
                        onChangeText={text => onChangeText(text)}
                        value={value}
                        className='mb-2 border rounded-lg border-black/30 h-32'
                      />
                      <View className='flex justify-center items-center'>
                        <Button title="Report" onPress={() => setModalVisible(false)} className='w-[48%] rounded-lg bg-[#FFB300] '/>
                      </View>
                    </View>
                  </View>
              </Modal>
              
              <View className='w-full flex-row justify-center gap-4'>
                  <Button title="Report a Problem" onPress={() => setModalVisible(true)} className='w-[48%] rounded-lg bg-[#FFB300]'/>
                  <Button title="Live Chat" onPress={() => alert('Pressed!')} className='w-[48%] rounded-lg bg-[#FFB300]'/>
              </View>
          </View>
        </ScrollView>
      </View>
    </>
  );
}

export default Station;