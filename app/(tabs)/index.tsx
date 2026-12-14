import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import CircularProgress from 'react-native-circular-progress-indicator';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import MonthlyBudget from '~/components/MonthlyBudget';
import ChargingQueueCard from '~/components/ChargingQueueCard';
import { useAuth } from '~/context/AuthContext';
import ChargingDashboardCard from '~/components/ChargingDashboardCard';
import BookmarkList from '~/components/List/BookmarkIndexList';
import HomeReservationList from '~/components/List/HomeReservationList';
import { useHomeViewModel } from '~/viewModels/useHomeViewModel';
import OngoingDemoSessionCard from '~/components/OngoingDemoSessionCard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';


const App = () => {
  const vm = useHomeViewModel();
  const { user } = useAuth();
  const budget = vm.chargingDashboard.data?.monthly_budget;
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1">
      <ScrollView 
        className="flex-1 p-4" 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 140 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={vm.refreshing} onRefresh={vm.onRefresh} />} 
      >
        <ChargingQueueCard />
        <ChargingDashboardCard summary={vm.chargingDashboard} onViewSessions={vm.navigateChargingHistory} />

        {budget && <MonthlyBudget key={user?.id} data={budget} refresh={vm.onRefresh} />}
        {/* Bookmarks Section */}
        <View className='w-full flex-row justify-between items-center mb-3'>
          <Text className='text-2xl font-semibold'>Bookmarks</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="View all bookmarks" onPress={vm.navigateToBookmarks}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 8 }}>
            <Text style={{ color: '#34733F', fontSize: 13, fontWeight: '600' }}>View all</Text>
            <MaterialIcons name='chevron-right' size={18} color="#34733F" />
          </TouchableOpacity>
        </View>
        <View style={{ flexShrink: 0 }} className="w-full bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-6 border border-gray-300">
          {!!vm.bookmarksError && <Text className="text-amber-800 mb-3">{vm.bookmarksError}</Text>}
          {vm.isLoading && !vm.bookmarks.length ? <View className="items-center py-4"><ActivityIndicator color="#25632B" /><Text>Loading bookmarks…</Text></View>
            : vm.bookmarksError && !vm.bookmarks.length ? null : <BookmarkList bookmarks={vm.bookmarks} navigateBookmarked={vm.navigateBookmarked} />}
        </View>

        {/* Ongoing Session Section */}
        <View className='w-full flex-row justify-between mb-2'>
          <Text className='text-2xl font-semibold'>Ongoing Session</Text>
        </View>

        {!!vm.stopChargingError && <Text accessibilityLiveRegion="polite" className="text-amber-800 mb-3">{vm.stopChargingError}</Text>}
        {vm.demoSession && <OngoingDemoSessionCard session={vm.demoSession} error={vm.demoSessionError} onStop={vm.stopDemoCharging} onCheckout={vm.resumeDemoCheckout} stopping={!!vm.stoppingSource} />}
        {!vm.demoSession && (vm.demoSessionLoading || vm.demoSessionError) && <View className="w-full bg-[#F5F5F5] rounded-xl p-4 mb-4 border border-gray-300">
          {vm.demoSessionLoading ? <View className="flex-row items-center">
            <ActivityIndicator color="#4CAF50" /><Text className="ml-2">Checking ongoing charging…</Text>
          </View> : <>
            <Text className="text-amber-800">{vm.demoSessionError}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={vm.onRefresh} className="mt-3">
              <Text className="text-[#25632B] font-semibold">Retry charging status</Text>
            </TouchableOpacity>
          </>}
        </View>}
        {!!vm.localSessionError && !vm.demoSession && <Text className="text-amber-800 mb-3">{vm.localSessionError}</Text>}
        {vm.isLoading && !vm.activeSession && !vm.demoSession && !vm.demoSessionLoading && <Text className="text-gray-600 mb-3">Checking local charging…</Text>}
        {(vm.activeSession || (!vm.isLoading && !vm.localSessionError && !vm.demoSession && !vm.demoSessionLoading && !vm.demoSessionError)) && <View className={`w-full bg-[#F5F5F5] rounded-xl shadow-sm p-4 mb-6 border border-gray-300 relative`}>
          <View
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
                value={vm.activeSession ? Math.round(Number(vm.activeSession.charging_percentage) || 0) : 0}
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

              <View style={{ flex: 1, marginLeft: 16 }}>
                <View className='mb-2'>
                  <View className='flex flex-row items-center font-medium '>
                    <MaterialIcons name='timelapse' size={20} className='w-[10%]' />
                    <Text>Charging time</Text>
                  </View>
                  <Text className='text-[#4CAF50] font-semibold text-2xl'>{vm.getSessionDuration()}</Text>
                </View>
                <View className='mb-2'>
                  <View className='flex-row items-center'>
                    <MaterialIcons name="bolt" size={20} />
                    <Text>Connector power</Text>
                  </View>
                  <Text className='text-[#4CAF50] font-semibold text-2xl'>
                    {vm.activeSession?.charger?.power_output != null ? `${vm.activeSession.charger.power_output} kW` : '— kW'}
                  </Text>
                </View>
                <View className='mb-2'>
                  <View className='flex-row items-center'>
                    <MaterialIcons name='money' size={20} className='w-[10%]' />
                    <Text>Cost</Text>
                  </View>
                  <Text className='text-[#4CAF50] font-semibold text-2xl'>
                    MYR {vm.activeSession ? parseFloat(vm.activeSession.cost).toFixed(2) : '0.00'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          {!!vm.activeSession && <TouchableOpacity accessibilityRole="button" disabled={!!vm.stoppingSource}
            onPress={vm.stopLocalCharging} className="rounded-xl bg-red-700 p-4 mt-4 items-center">
            <Text className="text-white font-bold">{vm.stoppingSource === 'local' ? 'Sending stop…' : 'Stop charging'}</Text>
          </TouchableOpacity>}
        </View>}

        {/* Reservation Section */}
        <View className='w-full flex-row justify-between items-center'>
          <Text className='text-2xl font-semibold'>Reservations</Text>
          <View className="flex-row gap-4">
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="View all local reservations" onPress={vm.navigateToHistory}><Text className="text-green-800 py-3">Local</Text></TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="View all partner reservations" onPress={vm.navigatePartnerReservations}><Text className="text-green-800 py-3">Partner</Text></TouchableOpacity>
          </View>
        </View>
        <View style={{ flexShrink: 0 }} className='w-full bg-[#F5F5F5] rounded-xl shadow-xl p-4 mb-4 border border-gray-300'>
          {!!vm.reservationsError && <Text className="text-amber-800 mb-3">{vm.reservationsError}</Text>}
          {!!vm.partnerReservationsError && <Text className="text-amber-800 mb-3">{vm.partnerReservationsError}</Text>}
          <HomeReservationList local={vm.reservations} partner={vm.partnerReservations} onLocal={vm.navigateReservation}
            onPartner={vm.navigatePartnerReservation} incomplete={!!vm.reservationsError || !!vm.partnerReservationsError}
            loading={vm.isLoading || vm.partnerReservationsLoading} />
        </View>
      </ScrollView>
    </View>
  );
}

export default App;
