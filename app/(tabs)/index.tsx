import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, TouchableOpacity, ScrollView } from 'react-native';
import { router } from 'expo-router';
import CircularProgress from 'react-native-circular-progress-indicator';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import ReportModal from '~/components/Modal/ReportModal';
import apiClient from '~/api/client';
import { useIsFocused } from '@react-navigation/native';

const App = () => {
  const isFocused = useIsFocused();
  const [show, setShow] = useState(true);
  const [modalVisibile, setModalVisible] = useState(false);
  const [bookmarks, setBookmarks] = useState([]);
  const [reservations, setReservations] = useState([]);

  useEffect(() => {
    const fetchBookmarks = async () => {
      try {
        const response = await apiClient.get(`/bookmarks/${1}`);
        setBookmarks(response.data);
      } catch (error) {
        console.error("Error fetching bookmarks:", error);
      }
    };

    const fetchReservations = async () => {
      try{
        const response = await apiClient.get(`/reservations/${1}`);
        setReservations(response.data.data);
      } catch (error) {
        console.error("Error fetching reservations:", error);
      }
    };

    fetchBookmarks();
    fetchReservations();
  }, [isFocused]);

  const submit = (data) => {
    submitFeedback(data.selectedOption, data.description);
    setModalVisible(false);
  }

  const submitFeedback = (reason, description) => {
    const feedbackData = {
      member_id: 1,
      reason: reason,
      description: description 
    };
    console.log("Feedback:", feedbackData);
    apiClient.post('/feedbacks', feedbackData)
      .then((response) => {
        console.log("Report submitted successfully:", response.data);
      })
      .catch((error) => {
        if (error.response) {
          console.error("Failed to submit report. Server responded with:", error.response.data);
        } else {
          console.error("Failed to submit report:", error.message);
        }
      });
  }

  const navigateBookmarked = (stationId) => {
    router.push({ pathname: "/station", params:{stationId:stationId}})
  }

  const navigateReservation = (reservationId) => {
    router.push({ pathname: "../reservation/reservation_detail", params : {reservationId:reservationId}})
  }

  return (
    <>
      {/* the home dashboard */}
      <View className="flex-1">
        <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, }} >
          <View className='w-full flex-[0.1] bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
            <View className=' flex-1 flex-row flex-wrap justify-between'>
              <View className='w-[48%] h-[48%] mb-4'>
                <Text className='font-bold '>Charging time</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>0 m</Text>
              </View >
              <View className='w-[48%] h-[48%] '>
                <Text className='font-bold'>Charging cost</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>MYR 0.00</Text>
              </View>
              <View className='w-[48%] h-[48%]'>
                <Text className='font-bold'>Energry consumed</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>0 kWh</Text>
              </View>
              <View className='w-[48%] h-[48%]'>
                <Text className='font-bold'>CO2 Saved</Text>
                <Text className='font-bold text-[#4CAF50] text-2xl'>0 g</Text>
              </View>
            </View>
          </View>
          {/* Favorites */}
          <View className='w-full flex-row justify-between items-center'>
            <Text className='text-2xl font-semibold'>Favorites</Text>
            <TouchableOpacity onPress={() => router.push({ pathname: "../favorites" })}>
              {/* <Text className='text-2xl font-semibold text-[#4CAF50]'>All Favorites</Text> */}
              <MaterialIcons name='chevron-right' size={34} color={'#4CAF50'} />
            </TouchableOpacity>
          </View>
          <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
            {bookmarks ? (
              bookmarks.slice(0, 3).map((bookmark) => (
                <Pressable onPress={() => navigateBookmarked(bookmark.station.id)} key={bookmark.id}>
                  <View className='shadow-lg rounded-lg mb-2'>
                    <View className='border border-gray-300 rounded-t-lg p-2 bg-[#F5F5F5] flex-row justify-between items-center'>
                      <Text className='font-semibold'>{bookmark.station.name}</Text>
                      <View className='flex-row items-center'>
                        <MaterialIcons name="star" size={22} color="#FFB300" />
                        <Text className='font-semibold text-xl text-[#FFB300]'>{Number(bookmark.station.average_rating || 0).toFixed(1)}</Text>
                      </View>
                    </View>
                    <View className='border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between'>
                      <Text>Type 2 (cable)</Text>
                      <Text>{bookmark.station.available_chargers_count} / {bookmark.station.chargers.length}</Text>
                    </View>
                  </View>
                </Pressable>
              ))
            ) : (
            <View className='flex-1 items-center justify-center mt-14 mb-14'>
              <Text className='text-gray-500'>No favorites added yet.</Text>
            </View>
            )}

          </View>
          <View className='w-full flex-row justify-between mb-2'>
            <Text className='text-2xl font-semibold'>Ongoing Session</Text>
          </View>
          <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
            {show ? (
            <TouchableOpacity onPress={() => router.push({ pathname: "/ongoingSession" })}>
              <View className='flex-row items-center'>
                <CircularProgress
                  value={22}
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
                  title={22 + 'kWh'}
                  titleColor={'#4CAF50'}
                  subtitle={'consumed'}
                  progressValueFontSize={32}
                  titleFontSize={15}
                  subtitleFontSize={10}
                  titleStyle={{ fontWeight: 'bold' }}
                  strokeLinecap={'round'}
                />
                <View className='flex-col ml-4 w-full'>
                  <View className='mb-2 '>
                    <View className='flex flex-row items-center font-medium '>
                      <MaterialIcons name='timelapse' size={20} className='w-[10%]' />
                      <Text className=''>Charging time</Text>
                    </View>
                    <Text className='text-[#4CAF50] font-semibold text-2xl'>00:10m</Text>
                  </View>
                  <View className='mb-2'>
                    <View className='flex-row items-center'>
                      <MaterialIcons name='money' size={20} className='w-[10%]' />
                      <Text className=''>Cost est.</Text>
                    </View>
                    <Text className='text-[#4CAF50] font-semibold text-2xl'>MYR 10.00</Text>
                  </View>
                  <View className=''>
                    <View className='flex-row items-center'>
                      <MaterialIcons name="bolt" size={24} className='w-[10%]' />
                      <Text className=''>Charging watt</Text>
                    </View>
                    <Text className='text-[#4CAF50] font-semibold text-2xl'>22 kWh</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
            ) : (
            <View className='flex-1 items-center justify-center mt-14 mb-14'>
              <Text className='text-gray-500'>No ongoing session.</Text>
            </View>
            )}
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
            {reservations ? (
              reservations.slice(0, 3).filter(reservation => reservation.status !== "Cancelled" && reservation.status !== "Completed" && reservation.status !== "No Show")
              .map((reservation)=>(
                <Pressable  key={reservation.id} onPress={() => navigateReservation(reservation.id)}>
                  <View className='shadow-lg rounded-lg mb-2'>
                    <View className='border border-gray-300 rounded-t-lg p-2 bg-[#F5F5F5] flex-row justify-between'>
                      <Text className='font-semibold'>{reservation.charger.station.name}</Text>
                      {/* <Text>Bay 1</Text> */}
                    </View>
                    <View className='border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between'>
                      <Text>{reservation.date}</Text>
                      <Text>{reservation.start_time} - {reservation.end_time}</Text>
                    </View>
                  </View>
                </Pressable>
              ))
            ) : (
            <View className='flex-1 items-center justify-center mt-14 mb-14'>
              <Text className='text-gray-500'>No Reservation.</Text>
            </View>
            )}
          </View>
          <ReportModal showModal={modalVisibile} closeModal={setModalVisible} action={submit} isReport={false} />
        <View>
          <Pressable onPress={()=>setModalVisible(true)}>
            <Text>Feedback</Text>
          </Pressable>
        </View>

        </ScrollView>
      </View>
    </>
  );
}


export default App;







