import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import CircularProgress from 'react-native-circular-progress-indicator';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import apiClient from '~/api/client';
import { useIsFocused } from '@react-navigation/native';
import { formatSecondToTime } from '~/utils/timeFormatter';
import BookmarkList from '~/components/List/BookmarkIndexList';
import ReservationList from '~/components/List/ReservationIndexList';
import { useAuth } from '~/context/AuthContext';

const App = () => {
  const { user, token } = useAuth();
  const isFocused = useIsFocused();
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [bookmarks, setBookmarks] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [dashboard, setDashboard] = useState({
    total_energy_consumed: 0,
    total_cost: 0,
    total_charging_time: 0,
    total_co2_saved: 0
  });
  const fetchAll = async () => {
    setIsLoading(true);

    try {
      const [bookmarksRes, reservationsRes, dashboardRes] = await Promise.all([
        apiClient.get(`/bookmarks`),
        apiClient.get(`/reservations`),
        apiClient.get(`/sessions/dashboard`),
      ]);

      const sessionRes = await apiClient.get('/sessions/ongoing');
      console.log("Active Session Response:", sessionRes);

      setBookmarks(bookmarksRes.data);
      setReservations(reservationsRes.data.data);
      setDashboard(dashboardRes.data.data);
      if (sessionRes && sessionRes.data && sessionRes.data.success && sessionRes.data.data) {
        setActiveSession(sessionRes.data.data);
      } else {
        setActiveSession(null);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      setActiveSession(null);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!user || !token) {
      return;
    }
    fetchAll();
  }, [isFocused, user, token]);

  const navigateBookmarked = (stationId) => {
    router.push({ pathname: "/station", params: { stationId: stationId } })
  }

  const navigateReservation = (reservationId) => {
    router.push({ pathname: "../reservation/reservation_detail", params: { reservationId: reservationId } })
  }

  const navigateSession = () => {
    router.push({ pathname: "../ongoingSession" })
  }
  const getSessionDuration = () => {
    if (!activeSession) return "00:00";
    const start = new Date(activeSession.start_time);
    const now = new Date();
    const diffMs = now - start;
    const diffMins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}m`;
  };


  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }
  const onRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };
  return (
    <>
      {/* the home dashboard */}
      <View className="flex-1">
        <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} >
          <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
            <View className=' flex-1 flex-row flex-wrap justify-between'>
              <View className='w-[48%] h-[48%] mb-4'>
                <Text className='font-bold '>Charging time</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>{formatSecondToTime(dashboard.total_charging_time ?? 0)}</Text>
              </View >
              <View className='w-[48%] h-[48%] '>
                <Text className='font-bold'>Charging cost</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>MYR {(dashboard.total_cost ?? 0).toFixed(2)}</Text>
              </View>
              <View className='w-[48%] h-[48%]'>
                <Text className='font-bold'>Energry consumed</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>{(dashboard.total_energy_consumed ?? 0).toFixed(2)} kWh</Text>
              </View>
              <View className='w-[48%] h-[48%]'>
                <Text className='font-bold'>CO2 Saved</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>{(dashboard.total_co2_saved ?? 0).toFixed(2)} kg</Text>
              </View>
            </View>
          </View>
          {/* Bookmark */}
          <View className='w-full flex-row justify-between items-center'>
            <Text className='text-2xl font-semibold'>Bookmarks</Text>
            <TouchableOpacity onPress={() => router.push({ pathname: "../bookmarks" })}>
              <MaterialIcons name='chevron-right' size={34} color={'#4CAF50'} />
            </TouchableOpacity>
          </View>
          <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
            <BookmarkList bookmarks={bookmarks} navigateBookmarked={navigateBookmarked} />
          </View>
          <View className='w-full flex-row justify-between mb-2'>
            <Text className='text-2xl font-semibold'>Ongoing Session</Text>
          </View>

          <View className={`w-full bg-[#F5F5F5] rounded-xl shadow-sm p-4 mb-6 border border-gray-300 relative`}>
            <TouchableOpacity
              disabled={!activeSession}
              onPress={() => router.push("/ongoingSession")}
              className={!activeSession ? 'opacity-20' : ''}
            >
              {!activeSession && (
                <View className="absolute inset-0 items-center justify-center z-10 rounded-xl bg-gray-100 opacity-90 w-full h-full">
                  <MaterialIcons name="ev-station" size={40} color="#9CA3AF" />
                  <Text className="text-gray-500 font-bold text-lg mt-2">No Ongoing Session</Text>
                </View>
              )}
              <View className='flex-row items-center'>
                {/* Circular Progress */}
                <CircularProgress
                  value={activeSession ? parseFloat(activeSession.charging_percentage) : 0}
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
                  title={activeSession ? `${parseFloat(activeSession.energy_consumed).toFixed(1)} kWh` : '0 kWh'}
                  titleColor={'#4CAF50'}
                  subtitle={'consumed'}
                  progressValueFontSize={32}
                  titleFontSize={15}
                  subtitleFontSize={10}
                  titleStyle={{ fontWeight: 'bold' }}
                  strokeLinecap={'round'}
                />

                {/* Details Column */}
                <View className='flex-col ml-4 w-full'>
                  <View className='mb-2 '>
                    <View className='flex flex-row items-center font-medium '>
                      <MaterialIcons name='timelapse' size={20} className='w-[10%]' />
                      <Text className=''>Charging time</Text>
                    </View>
                    <Text className='text-[#4CAF50] font-semibold text-2xl'>{getSessionDuration()}</Text>
                  </View>
                  <View className='mb-2'>
                    <View className='flex-row items-center'>
                      <MaterialIcons name='money' size={20} className='w-[10%]' />
                      <Text className=''>Cost est.</Text>
                    </View>
                    <Text className='text-[#4CAF50] font-semibold text-2xl'>{activeSession ? parseFloat(activeSession.cost).toFixed(2) : '0.00'}</Text>
                  </View>
                  <View className=''>
                    <View className='flex-row items-center'>
                      <MaterialIcons name="bolt" size={24} className='w-[10%]' />
                      <Text className=''>Charging watt</Text>
                    </View>
                    <Text className='text-[#4CAF50] font-semibold text-2xl'>{activeSession ? `${activeSession.energy_consumed} kWh` : '0 kWh'}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          </View>
          {/* Reservation */}
          <View className='w-full flex-row justify-between items-center'>
            <Text className='text-2xl font-semibold'>Reservation</Text>
            <TouchableOpacity onPress={() => router.push({ pathname: "../reservation/reservation_history" })}>
              {/* <Text className='text-2xl font-semibold text-[#4CAF50]'>All Reservation</Text> */}
              <MaterialIcons name='chevron-right' size={34} color={'#4CAF50'} />
            </TouchableOpacity>
          </View>
          <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
            <ReservationList reservations={reservations} navigateReservation={navigateReservation} />
          </View>
        </ScrollView>
      </View>
    </>
  );
}


export default App;