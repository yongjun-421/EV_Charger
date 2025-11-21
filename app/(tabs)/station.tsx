import { View, Text, Dimensions, ScrollView, Image, TouchableOpacity, ActivityIndicator} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import Button from '../../src/components/Button';
import { MaterialIcons } from '@expo/vector-icons';
import ReportModal from '~/components/Modal/ReportModal';
import { reviews } from '~/models/ReviewModel';
import { bays } from '~/models/ChargerModel';
import { stationInfo } from '~/models/StationInfo';
import apiClient from '~/api/client';
const screenWidth = Dimensions.get('window').width;

const Station = () => {
  const {stationId} = useLocalSearchParams();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stationData, setStationData] = useState(null);
  const [bookmarked, setBookmarked] = useState(null);
  const isCurrentlyBookmarked = bookmarked !== null;

  useEffect(() => {
    if(!stationId) return;
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [stationResponse, bookmarkResponse] = await Promise.all([
          apiClient.get(`/stations/${stationId}`),
          apiClient.get(`/bookmarks/1/${stationId}`)
            .catch(error => {
              if (error.response && error.response.status === 404) {
                return { data: null };
              }
              throw error;
            })
        ]);

        setStationData(stationResponse.data);
        setBookmarked(bookmarkResponse.data);

      } catch (e) {
        console.error("Failed to fetch initial data:", e);
        setError("Failed to load station data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [stationId]);

  const handleToggleBookmark = () => {
    if (isCurrentlyBookmarked) {
      // --- REMOVE BOOKMARK ---
      apiClient.delete(`/bookmarks/${bookmarked.id}`)
        .then(() => {
          setBookmarked(null); 
        })
        .catch((e) => {
          console.error("Failed to remove bookmark:", e);
        });
    } else {
      // --- ADD BOOKMARK ---
      // To be replaced with actual member_id when authentication is implemented
      apiClient.post(`/bookmarks`, {
        member_id: 1, 
        station_id: stationId
      }).then((response) => {
          setBookmarked(response.data);
        })
        .catch((e) => {
          console.error("Failed to add bookmark:", e);
        }); 
    }
  };

  const [modalVisibile, setModalVisible] = useState(false);

  const submit = (data) => {
    reportStationIssue(data.selectedOption, data.description);

    setModalVisible(false);
  }

  const navigateToStation = () => {
    router.push({ pathname: "/map/map", params: {
        stationLatitude : stationData.latitude, 
        stationLongitude : stationData.longitude
      }
    });
  }

  const navigateToReservation = (stationId) => {
    router.push({ pathname: "/../reservation/reservation",params : {stationId:stationId} });
  }

  const reportStationIssue = (reason, description) => {
    const reportData = {
      member_id: 1,
      station_id: stationId,
      reason: reason,
      description: description 
    };

    console.log("Submitting report with data:", reportData); // Critical for debugging

    apiClient.post('/reports', reportData)
      .then((response) => {
        console.log("Report submitted successfully:", response.data);
        // Optional: Show a success message to the user
      })
      .catch((error) => {
        // This will now give you a much more accurate error message
        if (error.response) {
          console.error("Failed to submit report. Server responded with:", error.response.data);
        } else {
          console.error("Failed to submit report:", error.message);
        }
      });
  }

  if (isLoading) {
    return (
      <View className='flex-1 justify-center items-center'>
        <ActivityIndicator size="large" />
        <Text>Loading station data...</Text>
      </View>
    );
  }

  if(error) {
    return (
      <View className='flex-1 justify-center items-center'>
        <Text>{error}</Text>
      </View>
    );
  }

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
            <Image source={{ uri: stationData.picture }}
              className='w-full h-52'
              style={{ width: screenWidth, height: 200 }} />
          </View>
          <View className='flex-1 mx-4 mt-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300 '>
              <Text className='font-semibold text-2xl '>{stationData.name}</Text>
              <View className="flex-row p-2">
                {/* Left section */}
                <View className="w-1/2 items-center justify-center">
                  <Text className="text-gray-600 text-sm font-medium">Operator</Text>
                  <Text className="text-base font-semibold text-black mt-1">
                    {stationData.operator}
                  </Text>
                </View>

                {/* Right section */}
                <View className="w-1/2 items-center justify-center">
                  <Text className="text-gray-600 text-sm font-medium">Operating Hours</Text>
                  <Text className="text-base font-semibold text-black mt-1">
                    {stationData.operating_hours}
                  </Text>
                </View>
              </View>

              <Text className='mb-2'>{stationData.address}</Text>
              <View className='flex flex-row justify-between mx-10 mt-auto'>
                <TouchableOpacity onPress={() => navigateToStation()}>
                  <MaterialIcons name="navigation" size={34} color="#4CAF50" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => navigateToReservation(stationId)}>
                  <MaterialIcons name="edit-calendar" size={34} color="#4CAF50" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleToggleBookmark()}>
                  <MaterialIcons
                    name={isCurrentlyBookmarked ? "favorite" : "favorite-border"}
                    size={34}
                    color="#4CAF50"
                  />
                </TouchableOpacity>
              </View>
            </View>


            <View className='mb-2'><Text className='text-2xl font-semibold'>Connector</Text></View>
            {stationData.chargers.map((bay, i) => (
              <View key={`charger-${i}`} className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300'>
                <View className='flex flex-row '>
                  <View className='w-[13%] flex justify-center '>
                    <MaterialIcons name="cable" size={30} color="#000" />
                  </View>
                  <View className='w-[87%] flex flex-col '>
                    <View className='flex flex-row justify-between '>
                      <Text className='font-semibold'>{bay.connector_type}</Text>
                      <Text className={`ml-auto font-semibold
                          ${bay.status === 'Available' ? 'text-[#4CAF50]'
                          : bay.status === 'Occupied' || bay.status === 'Reserved' ? 'text-[#FFB300]' : 'text-[#F44336]'}`}>
                        {bay.status}
                      </Text>
                    </View>
                    <View className='flex flex-row justify-between'>
                      <Text>Bay {i + 1}</Text>
                      <Text>{bay.power_output}W | RM {bay.fee} per kWh</Text>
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

                        <MaterialIcons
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
            <ReportModal showModal={modalVisibile} closeModal={setModalVisible} action={submit} />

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
//alternative 1
{/* <View key={`charger-${i}`} className="w-full bg-[#F5F5F5] rounded-2xl shadow-lg p-4 mb-4 border border-gray-300">
  <View className="flex-row justify-between items-center mb-2">
    <View className="flex-row items-center">
      <MaterialIcons name="cable" size={28} color="#000" />
      <Text className="ml-2 font-semibold text-base">{bay.connector_type}</Text>
    </View>
    <Text
      className={`font-semibold text-base ${
        bay.status === 'Available'
          ? 'text-[#4CAF50]'
          : bay.status === 'Occupied'
          ? 'text-[#FFB300]'
          : 'text-[#F44336]'
      }`}
    >
      {bay.status}
    </Text>
  </View>

  <View className="border-t border-gray-300 my-2" />

  <View className="flex-row justify-between">
    <Text className="text-gray-700">Bay {i + 1}</Text>
    <Text className="text-gray-700">{bay.power_output}W | RM {bay.fee} per kWh</Text>
  </View>
</View> */}

//alternative 2
{/* <View key={`charger-${i}`} className="w-full flex-row bg-[#F5F5F5] rounded-2xl shadow-lg p-4 mb-4 border border-gray-300">
  <View className="w-[20%] items-center justify-center">
    <MaterialIcons name="cable" size={36} color="#000" />
  </View>
  <View className="flex-1 flex-col justify-center">
    <Text className="font-semibold text-base">{bay.connector_type}</Text>
    <Text
      className={`font-semibold ${
        bay.status === 'Available'
          ? 'text-[#4CAF50]'
          : bay.status === 'Occupied'
          ? 'text-[#FFB300]'
          : 'text-[#F44336]'
      }`}
    >
      {bay.status}
    </Text>
    <Text className="text-gray-700 mt-1">Bay {i + 1}</Text>
    <Text className="text-gray-700">{bay.power_output}W | RM {bay.fee} per kWh</Text>
  </View>
</View> */}
