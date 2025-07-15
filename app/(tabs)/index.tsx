import { View, Text, Pressable, SafeAreaView, TouchableOpacity, ScrollView, Dimensions } from 'react-native';
import {Link, router} from 'expo-router';
const screenHeight = Dimensions.get('window').height;

const App = ()=> {
  return (
    <>
    {/* the home dashboard */}
      <View className="flex-1">
        <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: screenHeight }} >
          <View className='w-full flew-[0.25] bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
            <View className=' flex-1 flex-row flex-wrap justify-between'>
              <View className='w-[48%] h-[48%] mb-4'>
                <Text className='font-bold'>Charging time</Text>
                <Text className='font-bold text-[#4CAF50] text-3xl'>0 m</Text>
              </View >
              <View className='w-[48%] h-[48%] '>
                <Text className='font-bold'>Charging cost</Text>
                <Text className='font-bold text-[#4CAF50] text-3xl'>MYR 0.00</Text>
              </View>
              <View className='w-[48%] h-[48%]'>
                <Text className='font-bold'>Energry consumed</Text>
                <Text className='font-bold text-[#4CAF50] text-3xl'>0 kWh</Text>
              </View>
              <View className='w-[48%] h-[48%]'>
                <Text className='font-bold'>CO2 Saved</Text>
                <Text className='font-bold text-[#4CAF50] text-3xl'>0 g</Text>
              </View>
            </View>
          </View>
          {/* Favorites */}
          <View className='w-full flex-row justify-between mb-2'>
            <Text className='text-2xl font-semibold'>Favorites</Text>
            <TouchableOpacity onPress={() => router.push({pathname:"../favorites"})}>
              <Text className='text-2xl font-semibold text-[#4CAF50]'>All Favorites</Text>
            </TouchableOpacity>
          </View>
          <View className='w-full h-[0.25] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
            <Pressable onPress={() => {}}>
              <View className='shadow-lg rounded-lg mb-2'>
                <View className='border border-gray-300 rounded-t-lg p-2 bg-[#F5F5F5]'><Text className='font-semibold'>TARUMT Parking Lot</Text></View>
                <View className='border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between'>
                  <Text>Type 2 (cable)</Text>
                  <Text>1/3</Text>
                  </View>
              </View>
            </Pressable>
          </View>
          <View className='w-full flex-row justify-between mb-2'>
            <Text className='text-2xl font-semibold'>Ongoing Session</Text>
          </View>
          <View className='w-full h-[0.25] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'></View>
          <Text className="text-3xl font-bold text-gray-800">Welcome to My App!</Text>
          <Link href="/map/map">Go to Map</Link>
          <Pressable onPress={() => router.push({pathname:"/map/map"})}>
            <Text>Go to Map with Param</Text>
          </Pressable>
        </ScrollView>
      </View>
    </>
  );
}

export default App;


