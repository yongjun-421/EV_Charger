import React, { useRef, useState, useEffect } from 'react';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import type { RoamingStation } from '../services/RoamingService';
import { useTariffViewModel } from '../viewModels/useTariffViewModel';
import ChargerDetailsCard from './ChargerDetailsCard';
import ChargerTariffPrices from './ChargerTariffPrices';
import { router } from 'expo-router';
import { startDemoSession, sessionError } from '../services/RoamingSessionService';
import { demoStartBlockReason } from '../models/DemoChargingAvailability';
import { useChargingVehicles } from '../viewModels/useChargingVehicles';
import { useAuth } from '../context/AuthContext';
import { useIsFocused } from '@react-navigation/native';
import PartnerBookmarkButton from './PartnerBookmarkButton';
import { useChargingProximity } from '../viewModels/useChargingProximity';
import { chargingPoint } from '../models/ChargingProximity';
import VehicleDropdown from './VehicleDropdown';
import { useReservationAvailability } from '../viewModels/useReservationAvailability';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';
import ChargingBatteryFields from './ChargingBatteryFields';
import { batteryPercent, chargingRangeError } from '../models/ChargingStart';

type PartnerDetailsProps = {
  station: RoamingStation; onRefresh: () => Promise<void>; initialConnectorId?: string; mode?: 'reserve' | 'charge'; fullPage?: boolean;
  initialSoc?: number; targetSoc?: number; initialVehicleId?: number;
};
export default function MapProviderDetails(props: PartnerDetailsProps) {
  const { token } = useAuth();
  return <PartnerDetails key={`${token}:${props.station.id}:${props.initialConnectorId ?? ''}:${props.initialVehicleId ?? ''}:${props.initialSoc ?? ''}:${props.targetSoc ?? ''}`} {...props} />;
}
function PartnerDetails({ station, initialConnectorId = '', mode = 'charge', fullPage = false, initialSoc, targetSoc = 100, initialVehicleId }: PartnerDetailsProps) {
  const vm = useTariffViewModel(false, station.id, true, initialConnectorId);
  const location = vm.location;
  const proximity = useChargingProximity(chargingPoint(location) || chargingPoint(station));
  const showCharging = (!fullPage && mode !== 'reserve') || !proximity.blockReason;
  const { user, token } = useAuth();
  const reservationAvailability = useReservationAvailability(user && token ? token : null, station.id, useIsFocused());
  const vehicles = useChargingVehicles(user && token ? token : null, useIsFocused(), initialVehicleId);
  const [batteryInput, setBatteryInput] = useState<{ vehicleId: number | null; current: string; target: string } | null>(null);
  const currentVehicleId = vehicles.selected?.id ?? null;
  const planned = initialSoc != null && !!initialVehicleId && currentVehicleId === initialVehicleId;
  const hasTrip = initialSoc != null && !!initialVehicleId;
  const currentText = batteryInput?.vehicleId === currentVehicleId ? batteryInput.current : '';
  const targetText = batteryInput?.vehicleId === currentVehicleId ? batteryInput.target : '';
  const currentSoc = hasTrip ? initialSoc : batteryPercent(currentText);
  const chargingTarget = hasTrip ? targetSoc : batteryPercent(targetText);
  const batteryError = chargingRangeError(currentSoc, chargingTarget);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const startBusy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const blockReason = (vm.loading || vm.isRefreshing ? 'Checking current prices and charger availability…'
    : demoStartBlockReason(location, vm.connector)) || vehicles.blockReason || proximity.blockReason
    || (hasTrip && !planned ? 'Return to Trip Planner and select an available vehicle.' : null)
    || batteryError;
  const canStart = !blockReason;
  const stale = location?.stale ?? station.stale;
  const providerMessage = stale ? 'Charger information is temporarily unavailable. Checking again automatically…' : '';
  const focused = useIsFocused();
  const reload = useRef(vm.reload); reload.current = vm.reload;
  useEffect(() => {
    if (!focused || vm.loading || vm.isRefreshing || (!stale && !vm.error)) return;
    const retry = setTimeout(() => { void reload.current(); }, 10000);
    return () => clearTimeout(retry);
  }, [focused, stale, vm.error, vm.loading, vm.isRefreshing]);
  const start = async () => {
    if (!canStart || !location || !vm.connector || !vehicles.selected || currentSoc == null || chargingTarget == null || startBusy.current) return;
    startBusy.current = true; setStarting(true); setStartError('');
    try {
      // The proximity hook owns location errors and clears them on fresh GPS updates.
      let fix;
      try { fix = await proximity.checkNow(); } catch { return; }
      if (!mounted.current) return;
      await startDemoSession(location.id, vm.connector.id, vehicles.selected.id, fix, currentSoc, chargingTarget);
      if (mounted.current) router.replace('/(tabs)');
    } catch (e) { if (mounted.current) setStartError(e instanceof Error && !(e as any).response ? e.message : sessionError(e)); }
    finally { startBusy.current = false; if (mounted.current) setStarting(false); }
  };
  const reserveDisabled = vm.loading || vm.isRefreshing || !!stale || reservationAvailability.loading
    || !!reservationAvailability.error || !location?.connectors.some(item => !reservationAvailability.isReserved(item.id));
  return <ChargerDetailsCard name={location?.name ?? station.name} provider={location?.operator ?? station.operator}
    address={location?.address ?? station.address}
    onReserve={location?.is_simulated ? () => {
      if (!reserveDisabled) router.push({ pathname: '/schedulePartnerReservation', params: { locationId: location.id, stationName: location.name } });
    } : undefined}
    reserveDisabled={reserveDisabled}
    onOpenDetails={!fullPage && mode === 'reserve' ? () => router.push({ pathname: '/partnerCharger',
      params: { station: JSON.stringify(station), connectorId: vm.connector?.id ?? '' },
    }) : undefined}
    notice={<>
      {!!providerMessage && <Text accessibilityLiveRegion="polite" style={styles.warning}>{providerMessage}</Text>}
      {vm.loading && <ActivityIndicator color="#388E3C" />}
      {!!vm.error && <Text accessibilityLiveRegion="polite" style={styles.warning}>{vm.error}</Text>}
      {!!reservationAvailability.error && <Text style={styles.warning}>{reservationAvailability.error}</Text>}
      {!!location?.connectors.length && location.connectors.every(item => reservationAvailability.isReserved(item.id)) &&
        <Text style={styles.warning}>All chargers are reserved until their reservations are released.</Text>}
    </>}
    connectorNotice={<>
      {showCharging && !!location?.connectors.length && <Text style={styles.body}>Tap a connector to select it.</Text>}
      {vm.requestedConnectorMissing && <Text accessibilityLiveRegion="polite" style={styles.warning}>
        The scanned connector is no longer listed. Choose another connector or scan its code again.
      </Text>}
    </>}
    connectors={(location?.connectors ?? []).map((connector, index) => ({
      id: connector.id, type: connector.standard, label: fullPage ? `Bay ${index + 1}` : connector.label, powerKw: connector.power_kw,
      availability: connector.booking ? 'reserved' : connector.availability, selected: showCharging && connector.id === vm.connector?.id,
      disabled: starting || vm.isRefreshing,
      onSelect: showCharging ? () => vm.selectConnector(connector.id) : undefined,
      notice: <>
        {reservationAvailability.isReserved(connector.id) && <Text style={styles.warning}>Reserved · cannot be reserved again until released</Text>}
        {connector.booking && <Text style={styles.warning}>{connector.booking.mine ? 'Your booking' : 'Booked by another driver'} until {new Date(connector.booking.ends_at).toLocaleString()}</Text>}
      </>,
      price: <ChargerTariffPrices connector={connector} compact={fullPage} />,
    }))}>
    {fullPage && <>
      {!!location?.connectors.some(connector => connector.tariffs.length) && <Text style={styles.secondary}>Prices exclude VAT.</Text>}
      <TouchableOpacity accessibilityRole="button" onPress={() => {
        const point = chargingPoint(location) || chargingPoint(station);
        if (point) router.push({ pathname: '/map/map', params: {
          stationLatitude: String(point.latitude), stationLongitude: String(point.longitude),
          chargerSource: 'ocpi', chargerId: station.id,
        } });
      }} style={styles.refresh}>
        <Text style={styles.provider}>Navigate to charger</Text>
      </TouchableOpacity>
    </>}
    <PartnerBookmarkButton locationId={station.id} appearance={fullPage ? 'button' : 'icon'} />
    {location && <>
      {!showCharging && <Text style={styles.body}>{proximity.blockReason} You can still reserve this charger for later.</Text>}
      {showCharging && <>
        {vm.connector && <Text style={styles.provider} accessibilityLiveRegion="polite">Selected: {vm.connector.standard} · {vm.connector.label}</Text>}
        {location.is_simulated && <>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/partnerReservations')}>
            <Text style={styles.provider}>My partner reservations →</Text>
          </TouchableOpacity>
          <Text style={styles.heading}>{hasTrip ? 'Your planned vehicle' : 'Choose your vehicle'}</Text>
          {!hasTrip && <Text style={styles.body}>Select the vehicle you are charging.</Text>}
          {vehicles.loading && <ActivityIndicator color="#388E3C" />}
          {!!vehicles.error && <Text style={styles.warning}>{vehicles.error}</Text>}
          {!vehicles.loading && !vehicles.error && !vehicles.rows.length && <Text style={styles.body}>You have no saved vehicles yet.</Text>}
          {hasTrip ? <>
            {!!vehicles.selected && <Text style={styles.body}>{vehicles.selected.name} · {vehicles.selected.licensePlate}</Text>}
            <Text style={styles.provider}>Battery: {initialSoc}% → {targetSoc}%</Text>
            {!vehicles.loading && !vehicles.error && !planned && <Text style={styles.warning}>Your planned vehicle is no longer available. Return to Trip Planner and select a vehicle.</Text>}
          </> : <>
          <VehicleDropdown vehicles={vehicles.rows} selectedId={vehicles.selected?.id ?? null} onSelect={vehicles.select}
            disabled={starting || vehicles.loading || !!vehicles.error} />
          <ChargingBatteryFields current={currentText} target={targetText} disabled={starting || !vehicles.selected}
            onCurrentChange={current => setBatteryInput({ vehicleId: currentVehicleId, current, target: targetText })}
            onTargetChange={target => setBatteryInput({ vehicleId: currentVehicleId, current: currentText, target })} />
          <TouchableOpacity accessibilityRole="button" disabled={starting} onPress={() => router.push('/addvehicle')} style={styles.refresh}>
            <Text style={styles.provider}>Add vehicle</Text>
          </TouchableOpacity>
          </>}
          {!!vehicles.error && <TouchableOpacity accessibilityRole="button" disabled={starting} onPress={vehicles.refresh} style={styles.refresh}>
            <Text style={styles.provider}>Retry vehicles</Text>
          </TouchableOpacity>}
          {!!startError && <Text style={styles.warning}>{startError}</Text>}
          <Text style={proximity.blockReason ? styles.warning : styles.provider} accessibilityLiveRegion="polite">
            {proximity.blockReason || `You are ${Math.round(proximity.distance ?? 0)} m from this charger. Start is available within 100 m.`}
          </Text>
          <TouchableOpacity accessibilityRole="button" disabled={!canStart || starting} onPress={() => void start()}
            accessibilityState={{ disabled: !canStart || starting, busy: starting }}
            style={[styles.refresh, (!canStart || starting) && { opacity: 0.5 }]}>
            <Text style={styles.provider}>{starting ? 'Sending start…' : 'Start charging'}</Text>
          </TouchableOpacity>
          {!!blockReason && blockReason !== proximity.blockReason && <Text accessibilityLiveRegion="polite" style={styles.secondary}>{blockReason}</Text>}
        </>}
      </>}
    </>}
  </ChargerDetailsCard>;
}
