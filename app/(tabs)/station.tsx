import { View, Text, Dimensions, ScrollView, Image, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useIsFocused } from '@react-navigation/native';
import Button from '../../src/components/Button';
import ReportModal from '~/components/Modal/ReportModal';
import PopUpModal from '~/components/Modal/PopUpModal';
import ChargerList from '~/components/List/ChargerList';
import ReviewList from '~/components/List/ReviewList';
import apiClient from '~/api/client';
import { useAuth } from '~/context/AuthContext';

const screenWidth = Dimensions.get('window').width;

const Station = () => {
  const { user, token } = useAuth();
  const { stationId } = useLocalSearchParams();
  const isFocused = useIsFocused();
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stationData, setStationData] = useState(null);
  const [bookmarked, setBookmarked] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const [reportModalVisible, setReportModalVisible] = useState(false);
  
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [errorModalVisible, setErrorModalVisible] = useState(false);
  const [popupMessage, setPopupMessage] = useState("");

  const isCurrentlyBookmarked = bookmarked !== null;

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [stationResponse, bookmarkResponse, reviewsResponse] = await Promise.all([
        apiClient.get(`/stations/${stationId}`),
        apiClient.get(`/bookmarks/${user.id}/${stationId}`)
          .catch(error => {
            if (error.response && error.response.status === 404) {
              return { data: null };
            }
            throw error;
          }),
        apiClient.get(`/reviews/${stationId}`)
      ]);

      setStationData(stationResponse.data);
      setBookmarked(bookmarkResponse.data);
      setReviews(reviewsResponse.data);

    } catch (e) {
      console.error("Failed to fetch initial data:", e);
      setError("Failed to load station data.");
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };
  
  useEffect(() => {
    if (!stationId || !user || !token) return;
    fetchData();
  }, [stationId, isFocused, user, token]);

  const handleToggleBookmark = () => {
    if (isCurrentlyBookmarked) {
      apiClient.delete(`/bookmarks/${bookmarked.id}`)
        .then(() => setBookmarked(null))
        .catch((e) => console.error("Failed to remove bookmark:", e));
    } else {
      apiClient.post(`/bookmarks`, { station_id: stationId })
        .then((response) => setBookmarked(response.data))
        .catch((e) => console.error("Failed to add bookmark:", e));
    }
  };


  const submitReport = (data) => {
    setReportModalVisible(false);
    
    reportStationIssue(data.selectedOption, data.description);
  }

  const reportStationIssue = (reason, description) => {
    const reportData = {
      station_id: stationId,
      reason: reason,
      description: description
    };

    apiClient.post('/reports', reportData)
      .then((response) => {
        console.log("Report submitted successfully:", response.data);
        // Show Success Modal
        setSuccessModalVisible(true);
      })
      .catch((error) => {
        let msg = "Failed to submit report. Please try again.";
        if (error.response && error.response.data && error.response.data.message) {
            msg = error.response.data.message;
        } else if (error.message) {
            msg = error.message;
        }
        
        // Set error message and Show Error Modal
        setPopupMessage(msg);
        setErrorModalVisible(true);
      });
  }

  const navigateToStation = async () => {
    const services = await Location.hasServicesEnabledAsync();
    if (!services) {
      Alert.alert("Enable GPS", "Location services are turned off. Please turn on your GPS.");
      return;
    }
    router.push({
      pathname: "/map/map", params: {
        stationLatitude: stationData.latitude,
        stationLongitude: stationData.longitude
      }
    });
  }

  const navigateToReservation = (sid) => {
    router.push({ pathname: "/../reservation/reservation", params: { stationId: sid } });
  }

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (isLoading) {
    return (
      <View className='flex-1 justify-center items-center'>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text>Loading station data...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View className='flex-1 justify-center items-center'>
        <Text>{error}</Text>
      </View>
    );
  }

  return (
    <>
      <View className='flex-1'>
        <ScrollView 
            className="flex-1" 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 80 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} 
        >
          {/* Header Image */}
          <View className='relative'>
            <TouchableOpacity className='absolute top-1 left-1 z-10 m-4' onPress={() => router.push({ pathname: "/map/map" })}>
              <View className='border border-white/30 rounded-full w-11 h-11 bg-white/30 justify-center items-center'>
                <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" className="absolute top-2 left-2 z-10" />
              </View>
            </TouchableOpacity>
            <Image 
                source={{ uri: stationData.picture }}
                className='w-full h-52'
                style={{ width: screenWidth, height: 200 }} 
            />
          </View>

          {/* Info Card */}
          <View className='flex-1 mx-4 mt-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300 '>
              <Text className='font-semibold text-2xl '>{stationData.name}</Text>
              <View className="flex-row p-2">
                <View className="w-1/2 items-center justify-center">
                  <Text className="text-gray-600 text-sm font-medium">Operator</Text>
                  <Text className="text-base font-semibold text-black mt-1">{stationData.operator}</Text>
                </View>
                <View className="w-1/2 items-center justify-center">
                  <Text className="text-gray-600 text-sm font-medium">Operating Hours</Text>
                  <Text className="text-base font-semibold text-black mt-1">{stationData.operating_hours}</Text>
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
            <ChargerList chargers={stationData.chargers} />
          </View>

          {/* Reviews */}
          <View className='mx-4'><Text className='text-2xl font-semibold'>Review</Text></View>
          <ScrollView horizontal={true} showsHorizontalScrollIndicator={false} className='flex-1 p-4'>
            <ReviewList reviews={reviews} />
          </ScrollView>

          {/* Action Buttons */}
          <View className='mx-4 mb-4'>
            <View className='w-full flex-row justify-center gap-4'>
              <Button title="Report a Problem" onPress={() => setReportModalVisible(true)} className='w-[48%] rounded-lg bg-[#FFB300]' />
              <Button title="Live Chat" onPress={() => router.push({ pathname: '/live_chat' })} className='w-[48%] rounded-lg bg-[#FFB300]' />
            </View>
          </View>
        </ScrollView>

        <ReportModal 
            showModal={reportModalVisible} 
            closeModal={() => setReportModalVisible(false)} 
            action={submitReport} 
        />

        <PopUpModal
            showModal={successModalVisible}
            closeModal={() => setSuccessModalVisible(false)}
            action={() => setSuccessModalVisible(false)}
            header="Report Submitted"
            text="Thank you! Your report has been successfully submitted."
            buttonText="Close"
            buttonColor="#4CAF50"
            icon="check-circle"
            color="#4CAF50"
        />

        <PopUpModal
            showModal={errorModalVisible}
            closeModal={() => setErrorModalVisible(false)}
            action={() => setErrorModalVisible(false)}
            header="Submission Error"
            text={popupMessage}
            buttonText="Try Again"
            buttonColor="#F44336"
            icon="error-outline"
            color="#F44336"
        />

      </View>
    </>
  );
}

export default Station;