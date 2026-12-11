import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { upcomingHomeReservations } from '../../models/HomeReservations';

export default function HomeReservationList({ local, partner, onLocal, onPartner, incomplete = false, loading = false }:
  { local: any[]; partner: any[]; onLocal: (id: string) => void; onPartner: (id: string) => void; incomplete?: boolean; loading?: boolean }) {
  const rows = upcomingHomeReservations(local,partner);
  if (!rows.length && loading) return <View style={{alignItems:'center',paddingVertical:20}}><ActivityIndicator color="#25632B" /><Text>Loading reservations…</Text></View>;
  if (!rows.length) return <Text style={{color:'#666',paddingVertical:20}}>{incomplete ? 'Some reservations could not be loaded. Pull down to refresh.' : 'No upcoming reservations.'}</Text>;
  return <>{rows.map(row=><Pressable key={row.key} accessibilityRole="button"
    accessibilityLabel={`Open reservation at ${row.name}`} onPress={()=>row.source==='ocpi'?onPartner(row.id):onLocal(row.id)}
    style={{borderWidth:1,borderColor:'#CAD8CC',borderRadius:12,padding:14,marginBottom:10,gap:6}}>
    <Text style={{fontWeight:'700',fontSize:17}}>{row.name}</Text>
    <Text>{row.source==='ocpi'?'Partner charger · Simulation':'Local charger'}</Text>
    {!!row.connector && <Text>{row.connector}</Text>}
    <Text>{new Date(row.startsAt).toLocaleDateString()} · {new Date(row.startsAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})} – {new Date(row.endsAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</Text>
    <View><Text style={{color:'#25632B',fontWeight:'600'}}>{row.active?'Booking window active':'Upcoming reservation'}</Text></View>
  </Pressable>)}</>;
}
