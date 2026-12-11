import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { CircularProgressBase } from 'react-native-circular-progress-indicator';
import type { DemoSession } from '../services/RoamingSessionService';
import { chargingProgress } from '../models/ChargingProgress';
import { apiNow } from '../api/client';

const labels: Record<DemoSession['status'], string> = {
  pending_start: 'Waiting for charging to start', active: 'Charging', pending_stop: 'Waiting for charging to stop',
  completed: 'Completed', failed: 'Did not start',
};

// Home owns the ongoing charging controls; checkout only handles stopped sessions.
export default function OngoingDemoSessionCard({ session, error = '', onStop, onCheckout, stopping = false }: {
  session: DemoSession; error?: string; onStop?: () => void; onCheckout?: () => void; stopping?: boolean;
}) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [reducedMotion, setReducedMotion] = useState(true);
  const [now, setNow] = useState(apiNow());
  const pulse = useRef(new Animated.Value(1)).current;
  const progress = chargingProgress(session, now, !!error);
  const warning = error || session.warning;
  const { width, fontScale } = useWindowDimensions();
  const stacked = fontScale > 1.3 || width < 360;
  const radius = Math.min(86, Math.max(62, (width - 72) / 4));
  const animate = focused && foreground && progress.live && !progress.full && !reducedMotion;
  useEffect(() => {
    let alive = true;
    const app = AppState.addEventListener('change', next => setForeground(next === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) setReducedMotion(value); }).catch(() => {});
    return () => { alive = false; app.remove(); motion.remove(); };
  }, []);
  useEffect(() => {
    if (!focused || !foreground || !progress.live) return;
    setNow(apiNow());
    const timer = setInterval(() => setNow(apiNow()), 1000);
    return () => clearInterval(timer);
  }, [session.id, focused, foreground, progress.live]);
  useEffect(() => {
    if (!animate) { pulse.setValue(1); return; }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.4, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]));
    animation.start();
    return () => { animation.stop(); pulse.setValue(1); };
  }, [animate, pulse]);

  const content = <>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <View style={{ backgroundColor: '#E8F5E9', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 }}>
        <Text style={{ color: '#25632B', fontSize: 12, fontWeight: '700' }}>SIMULATED CHARGING</Text>
      </View>
    </View>
    <Text style={{ fontSize: 22, fontWeight: '700', color: '#183D20', marginTop: 14 }}>{session.station}</Text>
    <Text style={{ color: '#606C62', marginTop: 5 }}>{session.connector}</Text>
    {!!session.vehicle && <Text style={{ color: '#606C62', marginTop: 5 }}>{session.vehicle} · {session.license_plate}</Text>}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
      <Animated.View style={{ opacity: pulse }}><MaterialCommunityIcons name="lightning-bolt" size={22} color="#388E3C" /></Animated.View>
      <Text accessibilityLiveRegion="polite" style={{ flexShrink: 1, color: '#25632B', fontSize: 17, fontWeight: '700' }}>
        {warning ? 'Last known: ' : ''}{labels[session.status]}
      </Text>
    </View>
    {!!warning && <Text style={{ color: '#8A4B00', backgroundColor: '#FFF6DD', borderRadius: 10, padding: 12, marginTop: 10 }}>{warning}</Text>}
    <View style={{ flexDirection: stacked ? 'column' : 'row', alignItems: 'center', gap: 20, marginTop: 20 }}>
      <View style={{ alignItems: 'center' }}>
        {/* Android accessibility ranges require integers; use tenths of a percent. */}
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Simulated battery charge"
          accessibilityValue={progress.battery ? { min: 0, max: 1000, now: Math.round(progress.battery.percent * 10), text: `${progress.percent}, ${progress.remaining}` } : { text: 'Waiting for a battery reading' }}>
          <CircularProgressBase key={session.id} value={progress.battery?.percent ?? 0} maxValue={100}
            duration={reducedMotion || !focused || !foreground ? 0 : 800} radius={radius}
            activeStrokeColor="#4CAF50" activeStrokeSecondaryColor="#81C784" inActiveStrokeColor="#E3EDE4"
            inActiveStrokeOpacity={1} inActiveStrokeWidth={14} activeStrokeWidth={14} strokeLinecap="round">
            <View style={{ alignItems: 'center', width: radius * 2 - 32 }}>
              <Text style={{ color: '#25632B', fontSize: 12 }}>Battery</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: '#388E3C', fontSize: 29, fontWeight: '800', marginVertical: 4 }}>{progress.percent}</Text>
              <Text style={{ color: '#606C62', fontSize: 11 }}>of 100%</Text>
            </View>
          </CircularProgressBase>
        </View>
        <Text style={{ textAlign: 'center', color: '#25632B', fontWeight: '700', fontSize: 13, maxWidth: radius * 2 + 8, marginTop: 12 }}>{progress.remaining}</Text>
      </View>
      <View style={{ flex: stacked ? undefined : 1, alignSelf: 'stretch', justifyContent: 'center', gap: 16 }}>
        <Metric icon="timelapse" label="Charging time" value={progress.duration} />
        <Metric icon="ev-station" label="Energy delivered" value={session.kwh === null ? '— kWh' : `${session.kwh.toFixed(3)} kWh`} />
        <Metric icon="bolt" label="Connector power" value={session.power_kw === null ? '— kW' : `${session.power_kw} kW`} note="Rated capacity" />
        <Metric icon="payments" label="Cost" value={session.cost_estimate ? `MYR ${session.cost_estimate.total.toFixed(2)}` : 'MYR —'} note={session.cost_estimate ? 'Estimate · simulated' : 'Estimate unavailable'} />
      </View>
    </View>
    <View style={{ backgroundColor: '#F1F7F1', borderRadius: 12, padding: 12, marginTop: 20, gap: 5 }}>
      <Text style={{ color: '#606C62', fontSize: 12, lineHeight: 18 }}>
        {progress.battery
          ? `Demo battery starts at ${progress.battery.starting_percent}% · ${progress.battery.capacity_kwh} kWh ${progress.battery.capacity_assumed ? 'assumed battery capacity' : 'vehicle battery'}. Percentage is simulated from energy delivered.`
          : session.status === 'pending_start' ? 'Battery progress will appear when the provider confirms charging.' : 'Battery percentage is unavailable for this session. Start a new demo session to see battery progress.'}
      </Text>
    </View>
    <Text style={{ color: '#606C62', fontSize: 12, marginTop: 12 }}>{session.provider}</Text>
    <Text style={{ color: '#606C62', fontSize: 12, marginTop: 5 }}>Last received: {session.updated_at ? new Date(session.updated_at).toLocaleTimeString() : 'Not yet confirmed'}</Text>
    {onStop && session.status === 'active' && <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: stopping, busy: stopping }}
      disabled={stopping} onPress={onStop} style={{ backgroundColor: stopping ? '#BD7772' : '#B43D35', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 18 }}>
      <Text style={{ color: 'white', fontWeight: '700', fontSize: 16 }}>{stopping ? 'Sending stop…' : 'Stop charging'}</Text>
    </TouchableOpacity>}
    {onCheckout && session.status === 'pending_stop' && <TouchableOpacity accessibilityRole="button" onPress={onCheckout}
      style={{ backgroundColor: '#E8F5E9', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 18 }}>
      <Text style={{ color: '#25632B', fontWeight: '700', fontSize: 16 }}>View checkout</Text>
    </TouchableOpacity>}
  </>;
  const style = { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: '#DCE8DD', flexShrink: 0 as const };
  return <View style={[style, { marginBottom: 20 }]}>{content}</View>;
}

function Metric({ icon, label, value, note }: { icon: React.ComponentProps<typeof MaterialIcons>['name']; label: string; value: string; note?: string }) {
  return <View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <MaterialIcons name={icon} size={17} color="#718173" />
      <Text style={{ color: '#606C62', fontSize: 12, flexShrink: 1 }}>{label}</Text>
    </View>
    <Text style={{ color: '#388E3C', fontSize: 21, fontWeight: '700', marginTop: 3, fontVariant: ['tabular-nums'] }}>{value}</Text>
    {!!note && <Text style={{ color: '#606C62', fontSize: 11, marginTop: 2 }}>{note}</Text>}
  </View>;
}
