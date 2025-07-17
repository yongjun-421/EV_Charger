import { View, Text, Dimensions, ScrollView, Image } from 'react-native';
import Button from '../../src/components/Button';
const screenHeight = Dimensions.get('window').height;
const screenWidth = Dimensions.get('window').width;
const ChargerDetail = () => {
  return (
    <>
      <View className='flex-1'>
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: (screenHeight+100) }} >
        <View className='mt-14 relative'>
            <Text className="absolute top-1 left-1 z-10">Charger Detail</Text>
            <Image source={{ uri: 'https://picsum.photos/250?image=10' }}
                style={{ width: screenWidth, height: 200 }} />
        </View>
        <View className='flex-1 p-4'>
            <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                
            </View>
            <View className='mb-2'><Text className='text-2xl font-semibold'>Connector</Text></View>
            <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>

            </View>
            <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>

            </View>
            <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>

            </View>
            <View className='mb-2'><Text className='text-2xl font-semibold'>Review</Text></View>
            <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>

            </View>
            <View className='w-full flex-row justify-center gap-4'>
                <Button title="Report a Problem" onPress={() => alert('Pressed!')} className='w-[48%] rounded-lg bg-[#FFB300]'/>
                <Button title="Live Chat" onPress={() => alert('Pressed!')} className='w-[48%] rounded-lg bg-[#FFB300]'/>
            </View>
        </View>
        </ScrollView>
      </View>
    </>
  );
}

export default ChargerDetail;