import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform, ActivityIndicator } from 'react-native';
import ReservationDateTimePicker from '~/components/ReservationDateTimePicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PopUpModal from '~/components/Modal/PopUpModal';
import ChargerDetailsCard from '~/components/ChargerDetailsCard';
import ReservationTimeFields from '~/components/ReservationTimeFields';
import { chargerDetailsStyles as styles } from '~/components/ChargerDetailsStyles';
import { useReserveViewModel } from '../../src/viewModels/ReservationViewModel';

export default function Reserve() {
  const vm = useReserveViewModel();
  const { stationData, timeSlot, selectedBay, reservationAvailability, isSubmitting } = vm;
  const insets = useSafeAreaInsets();
  const [picker, setPicker] = useState<null | 'date' | 'start' | 'end'>(null);

  if (vm.isLoading) return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <ActivityIndicator color="#25632B" /><Text style={styles.body}>Loading station data…</Text>
  </View>;
  if (vm.error) return <View style={{ padding: 20 }}><Text style={styles.warning}>{vm.error}</Text></View>;
  if (!stationData) return null;

  const selectedCharger = selectedBay == null ? null : stationData.chargers?.[selectedBay];
  const cannotReserve = isSubmitting || !selectedCharger || !timeSlot.startTime || !timeSlot.endTime || reservationAvailability.loading
    || !!reservationAvailability.error || reservationAvailability.isReserved(String(selectedCharger?.id));
  const chooseTime = (event: any, value?: Date) => {
    if (Platform.OS === 'android') setPicker(null);
    if (event.type !== 'set' || !value) return;
    if (picker === 'date') vm.handleDateChange(event, value);
    else if (picker === 'start') vm.handleStartTimeChange(event, value);
    else vm.handleEndTimeChange(event, value);
  };

  return <ScrollView style={{ flex: 1, backgroundColor: 'white' }}
    contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 18 }}>
    <ChargerDetailsCard name={stationData.name} provider={stationData.operator || 'Local charging network'}
      address={stationData.address} operatingHours={stationData.operating_hours} showSessionHistory={false}
      connectorNotice={<>
        <Text style={styles.body}>Select a connector for your reservation.</Text>
        {reservationAvailability.loading && <Text style={styles.secondary}>Checking reservations…</Text>}
        {!!reservationAvailability.error && <Text style={styles.warning}>{reservationAvailability.error}</Text>}
      </>}
      connectors={(stationData.chargers ?? []).map((bay, index) => {
        const reserved = reservationAvailability.isReserved(String(bay.id));
        const power = bay.power_output == null || bay.power_output === '' ? NaN : Number(bay.power_output);
        const fee = bay.fee == null || bay.fee === '' ? NaN : Number(bay.fee);
        return {
          id: String(bay.id), type: bay.connector_type, label: `Bay ${index + 1}`,
          powerKw: Number.isFinite(power) && power > 0 ? power : null,
          availability: bay.status, selected: selectedBay === index,
          disabled: isSubmitting || reservationAvailability.loading || !!reservationAvailability.error || reserved,
          onSelect: () => vm.handleBaySelection(index),
          notice: reserved ? <Text style={styles.warning}>Reserved · unavailable until released</Text> : undefined,
          price: <Text style={Number.isFinite(fee) && fee >= 0 ? styles.provider : styles.warning}>
            {Number.isFinite(fee) && fee >= 0 ? `MYR ${fee.toFixed(2)} / kWh` : 'Price not available'}
          </Text>,
        };
      })}>
      <ReservationTimeFields date={timeSlot.date} start={timeSlot.startTime} end={timeSlot.endTime}
        disabled={isSubmitting} onSelect={setPicker} />
      {picker && <ReservationDateTimePicker key={picker} value={picker === 'date' ? timeSlot.date : (picker === 'start' ? timeSlot.startTime : timeSlot.endTime) || new Date()}
        mode={picker === 'date' ? 'date' : 'time'} minimumDate={picker === 'date' ? vm.today : undefined} onChange={chooseTime} />}
      {picker && Platform.OS !== 'android' && <TouchableOpacity accessibilityRole="button" onPress={() => setPicker(null)} style={styles.refresh}>
        <Text style={styles.provider}>Done</Text>
      </TouchableOpacity>}
      <TouchableOpacity accessibilityRole="button" onPress={vm.submitReservation} disabled={cannotReserve}
        style={[styles.refresh, cannotReserve && { opacity: 0.5 }]}>
        {isSubmitting ? <ActivityIndicator color="#25632B" /> : <Text style={styles.provider}>Reserve</Text>}
      </TouchableOpacity>
    </ChargerDetailsCard>
    <PopUpModal showModal={vm.modalVisible} closeModal={vm.closeModal} action={vm.closeModal}
      header="Reservation Successful" text="Your reservation has been successfully made." buttonText="Close"
      buttonColor="#4CAF50" icon="check-circle" color="#4CAF50" />
    <PopUpModal showModal={vm.errorModalVisible} closeModal={vm.closeErrorModal} action={vm.closeErrorModal}
      header="Error" text={vm.modalMessage} buttonText="OK" buttonColor="#F44336" icon="error-outline" color="#F44336" />
  </ScrollView>;
}
