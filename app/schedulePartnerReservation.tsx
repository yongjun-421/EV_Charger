import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import ReservationDateTimePicker from '~/components/ReservationDateTimePicker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '~/context/AuthContext';
import { PartnerReservationService, reservationError, type PartnerReservation } from '~/services/PartnerReservationService';
import { useTariffViewModel } from '~/viewModels/useTariffViewModel';
import { useReservationAvailability } from '~/viewModels/useReservationAvailability';
import ChargerDetailsCard from '~/components/ChargerDetailsCard';
import ReservationTimeFields from '~/components/ReservationTimeFields';
import ChargerTariffPrices from '~/components/ChargerTariffPrices';
import { chargerDetailsStyles as styles } from '~/components/ChargerDetailsStyles';
export default function SchedulePartnerReservation() {
  const params=useLocalSearchParams();
  const scalar=(value:unknown)=>typeof value==='string'?value:'';
  const id=scalar(params.id), locationId=scalar(params.locationId);
  const {user,token}=useAuth();
  const owner=user && token ? token : null;
  const focused=useIsFocused();
  const availability=useReservationAvailability(owner,id?'':locationId,focused);
  const tariff=useTariffViewModel(false,locationId,!id);
  const [connectorId,setConnectorId]=useState('');
  const connector=tariff.location?.connectors.find(item=>item.id===connectorId);
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  useEffect(()=>{const listener=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>listener.remove();},[]);
  const [date,setDate]=useState(()=>new Date());
  const [start,setStart]=useState<Date|null>(null);
  const [end,setEnd]=useState<Date|null>(null);
  const [picker,setPicker]=useState<null|'date'|'start'|'end'>(null);
  const [booking,setBooking]=useState<PartnerReservation|null>(null);
  const [saved,setSaved]=useState<PartnerReservation|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(!!id), [saving,setSaving]=useState(false);
  const [loadedKey,setLoadedKey]=useState('');
  const version=useRef(0), pending=useRef(false);
  const source=useRef('');
  const key=JSON.stringify([owner,id,locationId]);
  const visibleSaved=loadedKey===key?saved:null;
  const live=useRef({key,focused,foreground});live.current={key,focused,foreground};
  const insets=useSafeAreaInsets();
  useEffect(()=>{
    const request=++version.current;pending.current=false;setSaving(false);
    if(!owner || !focused || !foreground)return;
    const changed=source.current!==key;
    source.current=key;
    if(changed){setSaved(null);setError('');setBooking(null);setLoadedKey('');setPicker(null);setConnectorId('');setDate(new Date());setStart(null);setEnd(null);}
    if(!id){setLoading(false);setLoadedKey(key);return()=>{version.current++;pending.current=false;};}
    setLoading(true);
    PartnerReservationService.get(id).then(result=>{
      if(version.current!==request)return;
      setBooking(result);if(changed){setDate(new Date(result.starts_at));setStart(new Date(result.starts_at));setEnd(new Date(result.ends_at));}setLoadedKey(key);
      if(!result.can_edit)setError('This booking can no longer be edited. Open your reservations to review or cancel it.');
    }).catch(reason=>{if(version.current===request){setError(reservationError(reason));setLoadedKey(key);}})
      .finally(()=>{if(version.current===request)setLoading(false);});
    return()=>{version.current++;pending.current=false;};
  },[key,focused,foreground]);
  const save=async()=>{
    if(!owner || !focused || !foreground || live.current.key!==key || !live.current.focused || !live.current.foreground
      || pending.current || loading || loadedKey!==key || (id && !booking?.can_edit))return;
    if(!id && (availability.loading || availability.error || availability.isReserved(connectorId))){setError('This charger is reserved or its availability is being checked. Choose an unreserved charger.');return;}
    if(!id && (tariff.loading || tariff.isRefreshing || tariff.location?.stale || !connector || !['available','occupied'].includes(connector.availability))){setError('Choose an available charger type before reserving.');return;}
    if(!start || !end){setError('Choose a start time and end time for your reservation.');return;}
    const duration=end.getTime()-start.getTime();
    if(start.getTime()<=Date.now() || duration<900000 || duration>14400000 || start.getTime()>Date.now()+90*86400000){
      setError('Choose a future booking within 90 days, lasting 15 minutes to 4 hours.');return;
    }
    pending.current=true;const request=++version.current;setSaving(true);setError('');
    try {
      const result=await PartnerReservationService.save({starts_at:start.toISOString(),ends_at:end.toISOString(),
        ...(id?{}:{location_id:locationId,connector_id:connector!.id})},id || undefined);
      if(version.current===request)setSaved(result);
    }catch(reason){if(version.current===request){setError(reservationError(reason));availability.refresh();}}
    finally{if(version.current===request){pending.current=false;setSaving(false);}}
  };
  const choose=(event:any,value?:Date)=>{
    if(Platform.OS==='android')setPicker(null);
    if(event.type!=='set' || !value)return;
    if(picker==='date'){
      setDate(new Date(value));
      const change=(previous:Date|null)=>{if(!previous)return null;const next=new Date(previous);next.setFullYear(value.getFullYear(),value.getMonth(),value.getDate());return next;};
      setStart(change);setEnd(change);
    }else if(picker==='start' || picker==='end'){
      const next=new Date(date);next.setHours(value.getHours(),value.getMinutes(),0,0);
      if(picker==='start')setStart(next);else setEnd(next);
    }
  };
  const cannotSave = saving || !start || !end || loadedKey !== key || (!!id && !booking?.can_edit)
    || (!id && (!connector || availability.loading || !!availability.error
      || availability.isReserved(connectorId) || tariff.loading || tariff.isRefreshing || !!tariff.location?.stale));
  return <View style={{ flex: 1, backgroundColor: 'white' }}>
    <Stack.Screen options={{ title: id ? 'Edit reservation' : 'Reservation' }} />
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 18 }}>
      {!owner ? <Text style={styles.body}>Please sign in to reserve a charger.</Text> : visibleSaved ? <>
        <Text style={styles.title}>Booking saved</Text>
        <ChargerDetailsCard name={visibleSaved.station.name} provider={visibleSaved.station.operator}
          address={visibleSaved.station.address} showSessionHistory={false}
          connectors={[{ id: visibleSaved.connector_id, type: visibleSaved.connector, label: 'Booked connector',
            powerKw: null, availability: 'reserved', price: null }]}>
          {!!visibleSaved.vehicle && <Text style={styles.body}>{visibleSaved.vehicle} · {visibleSaved.license_plate}</Text>}
          <Text style={styles.body}>{new Date(visibleSaved.starts_at).toLocaleString()} – {new Date(visibleSaved.ends_at).toLocaleString()}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={styles.refresh}>
            <Text style={styles.provider}>Back to Home</Text>
          </TouchableOpacity>
        </ChargerDetailsCard>
      </> : loading || loadedKey !== key ? <ActivityIndicator color="#25632B" /> :
        <ChargerDetailsCard name={booking?.station.name || tariff.location?.name || scalar(params.stationName)}
          provider={booking?.station.operator || tariff.location?.operator || 'Partner charging network'}
          address={booking?.station.address || tariff.location?.address || ''} showSessionHistory={false}
          connectorNotice={!id ? <>
            <Text style={styles.body}>Select a connector for your reservation.</Text>
            {(tariff.loading || tariff.isRefreshing) && <ActivityIndicator color="#25632B" />}
            {!!tariff.error && <Text style={styles.warning}>{tariff.error}</Text>}
            {availability.loading && <Text style={styles.secondary}>Checking reservations…</Text>}
            {!!availability.error && <Text style={styles.warning}>{availability.error}</Text>}
          </> : undefined}
          connectors={id ? booking ? [{ id: booking.connector_id, type: booking.connector, label: 'Booked connector',
            powerKw: null, availability: 'reserved', price: null }] : [] : (tariff.location?.connectors ?? []).map((item, index) => {
            const reserved = availability.isReserved(item.id);
            return {
              id: item.id, type: item.standard, label: `Bay ${index + 1}`, powerKw: item.power_kw, availability: item.availability,
              selected: connectorId === item.id,
              disabled: saving || availability.loading || !!availability.error || reserved || tariff.loading || tariff.isRefreshing
                || !!tariff.location?.stale || !['available', 'occupied'].includes(item.availability),
              onSelect: () => { if (!availability.loading && !availability.error && !reserved) setConnectorId(item.id); },
              notice: reserved ? <Text style={styles.warning}>Reserved · unavailable until released</Text> : undefined,
              price: <ChargerTariffPrices connector={item} compact />,
            };
          })}>
          {!!id && !!booking?.vehicle && <Text style={styles.body}>{booking.vehicle} · {booking.license_plate}</Text>}
          {!id && !!tariff.location?.connectors.some(item => item.tariffs.length) && <Text style={styles.secondary}>Prices exclude VAT.</Text>}
          <ReservationTimeFields date={date} start={start} end={end} disabled={saving} onSelect={setPicker} />
          {picker && <ReservationDateTimePicker key={picker} value={picker === 'date' ? date : (picker === 'end' ? end : start) || new Date()}
            mode={picker === 'date' ? 'date' : 'time'}
            onChange={choose} minimumDate={picker === 'date' ? new Date() : undefined} />}
          {picker && Platform.OS !== 'android' && <TouchableOpacity accessibilityRole="button" onPress={() => setPicker(null)} style={styles.refresh}>
            <Text style={styles.provider}>Done</Text>
          </TouchableOpacity>}
          {!!error && <Text accessibilityLiveRegion="polite" style={styles.warning}>{error}</Text>}
          <TouchableOpacity accessibilityRole="button" disabled={cannotSave} onPress={() => void save()}
            style={[styles.refresh, cannotSave && { opacity: 0.5 }]}>
            {saving ? <ActivityIndicator color="#25632B" /> : <Text style={styles.provider}>{id ? 'Save new time' : 'Reserve'}</Text>}
          </TouchableOpacity>
        </ChargerDetailsCard>}
    </ScrollView>
  </View>;
}
