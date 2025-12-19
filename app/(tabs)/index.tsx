import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import CircularProgress from 'react-native-circular-progress-indicator';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { formatSecondToTime } from '~/utils/timeFormatter';
import BookmarkList from '~/components/List/BookmarkIndexList';
import ReservationList from '~/components/List/ReservationIndexList';
import { useHomeViewModel } from '~/viewModels/useHomeViewModel';

const App = () => {
  const vm = useHomeViewModel();

  if (vm.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <ScrollView 
        className="flex-1 p-4" 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={vm.refreshing} onRefresh={vm.onRefresh} />} 
      >
        {/* Dashboard Stats */}
        <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
          <View className=' flex-1 flex-row flex-wrap justify-between'>
            <View className='w-[48%] h-[48%] mb-4'>
              <Text className='font-bold'>Charging time</Text>
              <Text className='font-bold text-[#4CAF50] text-2xl'>
                {formatSecondToTime(vm.dashboard.total_charging_time ?? 0)}
              </Text>
            </View >
            <View className='w-[48%] h-[48%] '>
              <Text className='font-bold'>Charging cost</Text>
              <Text className='font-bold text-[#4CAF50] text-2xl'>
                MYR {(vm.dashboard.total_cost ?? 0).toFixed(2)}
              </Text>
            </View>
            <View className='w-[48%] h-[48%]'>
              <Text className='font-bold'>Energy consumed</Text>
              <Text className='font-bold text-[#4CAF50] text-2xl'>
                {(vm.dashboard.total_energy_consumed ?? 0).toFixed(2)} kWh
              </Text>
            </View>
            <View className='w-[48%] h-[48%]'>
              <Text className='font-bold'>CO2 Saved</Text>
              <Text className='font-bold text-[#4CAF50] text-2xl'>
                {(vm.dashboard.total_co2_saved ?? 0).toFixed(2)} kg
              </Text>
            </View>
          </View>
        </View>

        {/* Bookmarks Section */}
        <View className='w-full flex-row justify-between items-center'>
          <Text className='text-2xl font-semibold'>Bookmarks</Text>
          <TouchableOpacity onPress={vm.navigateToBookmarks}>
            <MaterialIcons name='chevron-right' size={34} color={'#4CAF50'} />
          </TouchableOpacity>
        </View>
        <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
          <BookmarkList bookmarks={vm.bookmarks} navigateBookmarked={vm.navigateBookmarked} />
        </View>

        {/* Ongoing Session Section */}
        <View className='w-full flex-row justify-between mb-2'>
          <Text className='text-2xl font-semibold'>Ongoing Session</Text>
        </View>

        <View className={`w-full bg-[#F5F5F5] rounded-xl shadow-sm p-4 mb-6 border border-gray-300 relative`}>
          <TouchableOpacity
            disabled={!vm.activeSession}
            onPress={vm.navigateSession}
            className={!vm.activeSession ? 'opacity-20' : ''}
          >
            {!vm.activeSession && (
              <View className="absolute inset-0 items-center justify-center z-10 rounded-xl bg-gray-100 opacity-90 w-full h-full">
                <MaterialIcons name="ev-station" size={40} color="#9CA3AF" />
                <Text className="text-gray-500 font-bold text-lg mt-2">No Ongoing Session</Text>
              </View>
            )}
            <View className='flex-row items-center'>
              <CircularProgress
                value={vm.activeSession ? parseFloat(vm.activeSession.charging_percentage) : 0}
                maxValue={100}
                radius={80}
                valuePrefix={<MaterialCommunityIcons name="lightning-bolt-outline" size={34} />}
                valueSuffix={<MaterialIcons name='percent' size={34} />}
                progressValueColor={'#4CAF50'}
                activeStrokeColor={'#4CAF50'}
                inActiveStrokeColor={'#D9D9D9'}
                inActiveStrokeOpacity={1}
                inActiveStrokeWidth={20}
                activeStrokeWidth={20}
                title={vm.activeSession ? `${parseFloat(vm.activeSession.energy_consumed).toFixed(1)} kWh` : '0 kWh'}
                titleColor={'#4CAF50'}
                subtitle={'consumed'}
                progressValueFontSize={32}
                titleFontSize={15}
                subtitleFontSize={10}
                titleStyle={{ fontWeight: 'bold' }}
                strokeLinecap={'round'}
              />

              <View className='flex-col ml-4 w-full'>
                <View className='mb-2'>
                  <View className='flex flex-row items-center font-medium '>
                    <MaterialIcons name='timelapse' size={20} className='w-[10%]' />
                    <Text>Charging time</Text>
                  </View>
                  <Text className='text-[#4CAF50] font-semibold text-2xl'>{vm.getSessionDuration()}</Text>
                </View>
                <View className='mb-2'>
                  <View className='flex-row items-center'>
                    <MaterialIcons name='money' size={20} className='w-[10%]' />
                    <Text>Cost est.</Text>
                  </View>
                  <Text className='text-[#4CAF50] font-semibold text-2xl'> 
                    MYR {vm.activeSession ? parseFloat(vm.activeSession.cost).toFixed(2) : '0.00'}
                  </Text>
                </View>
                <View>
                  <View className='flex-row items-center'>
                    <MaterialIcons name="bolt" size={24} className='w-[10%]' />
                    <Text>Charging watt</Text>
                  </View>
                  <Text className='text-[#4CAF50] font-semibold text-2xl'>
                    {vm.activeSession ? `${vm.activeSession.energy_consumed} kWh` : '0 kWh'}
                  </Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Reservation Section */}
        <View className='w-full flex-row justify-between items-center'>
          <Text className='text-2xl font-semibold'>Reservation</Text>
          <TouchableOpacity onPress={vm.navigateToHistory}>
            <MaterialIcons name='chevron-right' size={34} color={'#4CAF50'} />
          </TouchableOpacity>
        </View>
        <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
          <ReservationList reservations={vm.reservations} navigateReservation={vm.navigateReservation} />
        </View>
      </ScrollView>
    </View>
  );
}

export default App;