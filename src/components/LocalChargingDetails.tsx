import React, { useRef, useState, type ReactNode } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useChargingProximity } from '../viewModels/useChargingProximity';
import { chargingPoint } from '../models/ChargingProximity';
import { useChargingVehicles } from '../viewModels/useChargingVehicles';
import LocalMapDetails, { type LocalStation } from './LocalMapDetails';
import VehicleDropdown from './VehicleDropdown';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';
import ChargingBatteryFields from './ChargingBatteryFields';
import { batteryPercent, chargingRangeError } from '../models/ChargingStart';

export default function LocalChargingDetails({ station, children, initialSoc, targetSoc = 100, initialVehicleId, initialConnectorId }: {
  station: LocalStation; children?: ReactNode; initialSoc?: number; targetSoc?: number; initialVehicleId?: number; initialConnectorId?: string;
}) {
  const proximity = useChargingProximity(chargingPoint(station));
  const nearby = !proximity.blockReason;
  const { user, token } = useAuth();
  const vehicles = useChargingVehicles(nearby && user && token ? token : null, useIsFocused(), initialVehicleId);
  const planned = initialSoc != null && !!initialVehicleId;
  const [batteryInput, setBatteryInput] = useState<{ vehicleId: number | null; current: string; target: string } | null>(null);
  const currentVehicleId = vehicles.selected?.id ?? null;
  const currentText = batteryInput?.vehicleId === currentVehicleId ? batteryInput.current : '';
  const targetText = batteryInput?.vehicleId === currentVehicleId ? batteryInput.target : '';
  const currentSoc = planned ? initialSoc : batteryPercent(currentText);
  const chargingTarget = planned ? targetSoc : batteryPercent(targetText);
  const batteryError = chargingRangeError(currentSoc, chargingTarget);
  const [selectedId, setSelectedId] = useState<number | null>(station.chargers?.find(charger => String(charger.id) === initialConnectorId)?.id ?? null);
  const [checking, setChecking] = useState(false);
  const busy = useRef(false);
  const chargers = station.chargers ?? [];
  const allowed = (charger: typeof chargers[number]) => charger.can_start ?? charger.status === 'available';
  const selected = chargers.find(charger => charger.id === selectedId && allowed(charger))
    ?? chargers.find(allowed);
  const plannedVehicleReady = !planned || vehicles.selected?.id === initialVehicleId;
  const canStart = nearby && !!selected && !vehicles.blockReason && !!vehicles.selected && !checking && !batteryError && plannedVehicleReady;
  return <LocalMapDetails station={station} fullPage selectedChargerId={nearby ? selected?.id : undefined}
    onSelectCharger={nearby && !checking ? setSelectedId : undefined}>
    {children}
    <Text style={styles.body} accessibilityLiveRegion="polite">{proximity.blockReason
      ? `${proximity.blockReason} You can still reserve this charger for later.`
      : `You are ${Math.round(proximity.distance ?? 0)} m from this charger. Start is available within 100 m.`}</Text>
    {nearby && <>
      <Text style={styles.heading}>{planned ? 'Your planned vehicle' : 'Choose your vehicle'}</Text>
      {planned ? <>
        <Text style={styles.body}>{vehicles.selected ? `${vehicles.selected.name} · ${vehicles.selected.licensePlate}` : 'Checking your planned vehicle…'}</Text>
        <Text style={styles.provider}>Battery: {initialSoc}% → {targetSoc}%</Text>
        {!vehicles.loading && !plannedVehicleReady && <Text style={styles.warning}>Return to Trip Planner and select an available vehicle.</Text>}
      </> : <VehicleDropdown vehicles={vehicles.rows} selectedId={vehicles.selected?.id ?? null} onSelect={vehicles.select}
        disabled={vehicles.loading || !!vehicles.error || checking} />}
      {!planned && <ChargingBatteryFields current={currentText} target={targetText} disabled={checking || !vehicles.selected}
        onCurrentChange={current => setBatteryInput({ vehicleId: currentVehicleId, current, target: targetText })}
        onTargetChange={target => setBatteryInput({ vehicleId: currentVehicleId, current: currentText, target })} />}
      {!!vehicles.error && <TouchableOpacity accessibilityRole="button" onPress={vehicles.refresh} style={styles.refresh}>
        <Text style={styles.provider}>Retry vehicles</Text>
      </TouchableOpacity>}
      {!planned && !vehicles.loading && !vehicles.rows.length && <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/addvehicle')} style={styles.refresh}>
        <Text style={styles.provider}>Add vehicle</Text>
      </TouchableOpacity>}
      {(!selected || vehicles.blockReason) && <Text style={styles.warning}>{!selected
        ? 'No connector is available for you to start charging. Your reserved connector is usable during its booking window.' : vehicles.blockReason}</Text>}
      {!!vehicles.selected && !!batteryError && <Text style={styles.warning}>{batteryError}</Text>}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Start charging" disabled={!canStart}
        accessibilityState={{ disabled: !canStart, busy: checking }} style={[styles.refresh, !canStart && { opacity: 0.5 }]}
        onPress={async () => {
          if (!canStart || !selected || !vehicles.selected || currentSoc == null || chargingTarget == null || busy.current) return;
          busy.current = true;
          setChecking(true);
          try {
            await proximity.checkNow();
            router.push({ pathname: '/activate', params: { chargerId: String(selected.id), vehicleId: String(vehicles.selected.id),
              initialSoc: String(currentSoc), targetSoc: String(chargingTarget),
            } });
          } catch { /* The proximity hook displays GPS failures and clears them on recovery. */ }
          finally { busy.current = false; setChecking(false); }
        }}><Text style={styles.provider}>{checking ? 'Checking location…' : 'Start charging'}</Text>
      </TouchableOpacity>
    </>}
  </LocalMapDetails>;
}
