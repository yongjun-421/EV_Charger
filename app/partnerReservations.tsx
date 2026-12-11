import React from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '~/context/AuthContext';
import { usePartnerReservations } from '~/viewModels/usePartnerReservations';

export default function PartnerReservations() {
  const { user,token }=useAuth();
  const owner=user && token ? token : null;
  const vm=usePartnerReservations(owner,useIsFocused());
  const params=useLocalSearchParams();
  const selected=typeof params.bookingId==='string'?params.bookingId:'';
  const rows=selected?[...vm.rows.filter(row=>row.id===selected),...vm.rows.filter(row=>row.id!==selected)]:vm.rows;
  const insets=useSafeAreaInsets();
  return <View style={{flex:1,backgroundColor:'white'}}>
    <Stack.Screen options={{title:'Partner reservations'}} />
    <ScrollView contentContainerStyle={{padding:20,paddingBottom:insets.bottom+24,gap:16}}
      refreshControl={<RefreshControl refreshing={vm.loading} onRefresh={vm.refresh} />}>
      <Text style={{fontSize:24,fontWeight:'700'}}>Your partner bookings</Text>
      <Text>Simulated future bookings managed by this app. No reservation fee or real provider booking. Current charger availability still applies.</Text>
      {!owner ? <Text>Please sign in to see your reservations.</Text> : <>
        {!!vm.error && <View><Text style={{color:'#8A4B00'}}>{vm.error}</Text><TouchableOpacity accessibilityRole="button" onPress={vm.refresh}><Text>Refresh reservations</Text></TouchableOpacity></View>}
        {vm.loading && !vm.rows.length && <ActivityIndicator color="#25632B" />}
        {!vm.loading && !vm.error && !vm.rows.length && <Text>No partner reservations yet. Open a partner charger and choose Reserve for later.</Text>}
        {rows.map(booking=><View key={booking.id} style={{borderWidth:booking.id===selected?2:1,borderColor:booking.id===selected?'#25632B':'#CAD8CC',padding:16,borderRadius:12,gap:10}}>
          {booking.id===selected && <Text style={{color:'#25632B',fontWeight:'600'}}>Selected reservation</Text>}
          <Text style={{fontWeight:'700',fontSize:18}}>{booking.station.name}</Text>
          <Text>{booking.connector}</Text>
          {!!booking.vehicle && <Text>{booking.vehicle} · {booking.license_plate}</Text>}
          <Text>{new Date(booking.starts_at).toLocaleString()} – {new Date(booking.ends_at).toLocaleString()}</Text>
          <Text style={{color:'#25632B',fontWeight:'600'}}>{({scheduled:'Scheduled · simulation',active:'Booking window active',cancelled:'Cancelled',finished:'Finished'})[booking.status]}</Text>
          {booking.can_edit && <TouchableOpacity accessibilityRole="button" disabled={!!vm.busy || vm.loading}
            onPress={()=>router.push({pathname:'/schedulePartnerReservation',params:{id:booking.id}})}><Text style={{color:'#25632B'}}>Edit date and time</Text></TouchableOpacity>}
          {booking.can_cancel && <TouchableOpacity accessibilityRole="button" disabled={!!vm.busy || vm.loading}
            onPress={()=>Alert.alert('Cancel booking?','This cancels the booking only. It does not stop an ongoing charging session.',[
              {text:'Keep booking',style:'cancel'}, {text:'Cancel booking',style:'destructive',onPress:()=>void vm.cancel(booking.id)},
            ])}><Text style={{color:'#8A4B00'}}>{vm.busy===booking.id?'Cancelling…':'Cancel reservation'}</Text></TouchableOpacity>}
          <TouchableOpacity accessibilityRole="button" onPress={()=>router.push({pathname:'/partnerCharger',params:{station:JSON.stringify(booking.station),connectorId:booking.connector_id}})}>
            <Text style={{color:'#25632B'}}>Open charger</Text>
          </TouchableOpacity>
        </View>)}
        {vm.hasMore && <TouchableOpacity accessibilityRole="button" disabled={vm.loading || !!vm.busy} onPress={()=>void vm.loadMore()}><Text>Load more reservations</Text></TouchableOpacity>}
      </>}
    </ScrollView>
  </View>;
}
