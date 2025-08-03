import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

import '../../global.css';

const TripPlanner = () => {
  const [currentTab, setCurrentTab] = useState(0);
  return (
    <>
      <View className="flex-1">
        <View className='flex flex-row items-center w-full bg-white mt-12'>
          <View className='w-[50%] items-center'>
            <TouchableOpacity onPress={() => setCurrentTab(0)} className='p-4'>
              <Text className="text-xl font-bold text-gray-800">New Trip</Text>
            </TouchableOpacity>
            <View className={`h-1 w-full bg-[${currentTab === 0 ? '#81C784':'#D9D9D9'}]`} style={style.bottomShadow}/>
          </View>
          <View className='w-[50%] items-center'>
            <TouchableOpacity onPress={() => setCurrentTab(1)} className='p-4'>
              <Text className="text-xl font-bold text-gray-800">Previous Trip</Text>
            </TouchableOpacity>
            <View className={`h-1 w-full bg-[${currentTab === 1 ? '#81C784':'#D9D9D9'}]`} style={style.bottomShadow}/>
          </View>
        </View>
        {currentTab === 0 ? (
          <View className=''>
            <Text className="text-2xl font-bold text-gray-800">New Trip Content</Text>
            </View>
            ) : (
              <View className=''>
                <Text className="text-2xl font-bold text-gray-800">Previous Trip Content</Text>
          </View>
        )}
      </View>
    </>
  );
}


const style = StyleSheet.create({
  bottomShadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 2,
    elevation: 10,
  },
});


export default TripPlanner;

