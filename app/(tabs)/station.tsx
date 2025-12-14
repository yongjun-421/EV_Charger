import React from 'react';
import { View, Text, Dimensions, ScrollView, Image, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

// Components
import Button from '../../src/components/Button';
import ReportModal from '~/components/Modal/ReportModal';
import PopUpModal from '~/components/Modal/PopUpModal';
import ChargerList from '~/components/List/ChargerList';
import ReviewList from '~/components/List/ReviewList';

// ViewModel
import { useStationViewModel } from '~/viewModels/useStationViewModel';

const screenWidth = Dimensions.get('window').width;

const Station = () => {
  const { state, actions } = useStationViewModel();
  const { stationData, isLoading, error, reviews, refreshing, isCurrentlyBookmarked, modals } = state;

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
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={actions.onRefresh} />} 
        >
          {/* Header Image */}
          <View className='relative'>
            <TouchableOpacity 
              className='absolute top-1 left-1 z-10 m-4' 
              onPress={actions.navigateBack}
            >
              <View className='border border-white/30 rounded-full w-11 h-11 bg-white/30 justify-center items-center'>
                <MaterialIcons name="arrow-back" size={24} color="#F5F5F5" className="absolute top-2 left-2 z-10" />
              </View>
            </TouchableOpacity>
            
            {/* Added optional chaining just in case stationData is slow to render */}
            <Image 
                source={{ uri: stationData?.picture }}
                className='w-full h-52'
                style={{ width: screenWidth, height: 200 }} 
            />
          </View>

          {/* Info Card */}
          <View className='flex-1 mx-4 mt-4'>
            <View className='w-full flex bg-[#F5F5F5] rounded-xl shadow-xl p-4  mb-4 border border-gray-300 '>
              <Text className='font-semibold text-2xl '>{stationData?.name}</Text>
              <View className="flex-row p-2">
                <View className="w-1/2 items-center justify-center">
                  <Text className="text-gray-600 text-sm font-medium">Operator</Text>
                  <Text className="text-base font-semibold text-black mt-1">{stationData?.operator}</Text>
                </View>
                <View className="w-1/2 items-center justify-center">
                  <Text className="text-gray-600 text-sm font-medium">Operating Hours</Text>
                  <Text className="text-base font-semibold text-black mt-1">{stationData?.operating_hours}</Text>
                </View>
              </View>

              <Text className='mb-2'>{stationData?.address}</Text>
              
              <View className='flex flex-row justify-between mx-10 mt-auto'>
                <TouchableOpacity onPress={actions.navigateToStation}>
                  <MaterialIcons name="navigation" size={34} color="#4CAF50" />
                </TouchableOpacity>
                <TouchableOpacity onPress={actions.navigateToReservation}>
                  <MaterialIcons name="edit-calendar" size={34} color="#4CAF50" />
                </TouchableOpacity>
                <TouchableOpacity onPress={actions.handleToggleBookmark}>
                  <MaterialIcons
                    name={isCurrentlyBookmarked ? "favorite" : "favorite-border"}
                    size={34}
                    color="#4CAF50"
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View className='mb-2'><Text className='text-2xl font-semibold'>Connector</Text></View>
            <ChargerList chargers={stationData?.chargers} />
          </View>

          {/* Reviews */}
          <View className='mx-4'><Text className='text-2xl font-semibold'>Review</Text></View>
          <ScrollView horizontal={true} showsHorizontalScrollIndicator={false} className='flex-1 p-4'>
            <ReviewList reviews={reviews} />
          </ScrollView>

          {/* Action Buttons */}
          <View className='mx-4 mb-4'>
            <View className='w-full flex-row justify-center gap-4'>
              <Button 
                title="Report a Problem" 
                onPress={() => actions.setReportModalVisible(true)} 
                className='w-[48%] rounded-lg bg-[#FFB300]' 
              />
              <Button 
                title="Live Chat" 
                onPress={actions.navigateToChat} 
                className='w-[48%] rounded-lg bg-[#FFB300]' 
              />
            </View>
          </View>
        </ScrollView>

        {/* Modals */}
        <ReportModal 
            showModal={modals.report} 
            closeModal={() => actions.setReportModalVisible(false)} 
            action={actions.submitReport} 
        />

        <PopUpModal
            showModal={modals.success}
            closeModal={() => actions.setSuccessModalVisible(false)}
            action={() => actions.setSuccessModalVisible(false)}
            header="Report Submitted"
            text="Thank you! Your report has been successfully submitted."
            buttonText="Close"
            buttonColor="#4CAF50"
            icon="check-circle"
            color="#4CAF50"
        />

        <PopUpModal
            showModal={modals.error}
            closeModal={() => actions.setErrorModalVisible(false)}
            action={() => actions.setErrorModalVisible(false)}
            header="Submission Error"
            text={modals.popupMessage}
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