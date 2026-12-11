import React, { type ReactNode } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';
import ChargerDetailsCard from './ChargerDetailsCard';
import LocalBookmarkButton from './LocalBookmarkButton';

export type LocalCharger = {
  id: number; connector_type: string; power_output: number | string | null;
  fee: number | string | null; status: string; availability?: string; can_start?: boolean;
  booking?: { mine: boolean; date: string; start_time: string; end_time: string } | null;
};
export type LocalStation = {
  id: number; name: string; operator?: string; address: string; operating_hours?: string;
  latitude?: number | string | null; longitude?: number | string | null;
  chargers?: LocalCharger[];
};

export default function LocalMapDetails({ station, onOpenDetails, children, fullPage = false, showBookmark = false, selectedChargerId, onSelectCharger }: {
  station: LocalStation; onOpenDetails?: () => void; children?: ReactNode; fullPage?: boolean; showBookmark?: boolean;
  selectedChargerId?: number; onSelectCharger?: (id: number) => void;
}) {
  const chargers = station.chargers ?? [];
  return <ChargerDetailsCard name={station.name} provider={station.operator || 'Local charging network'}
    address={station.address} operatingHours={fullPage ? undefined : station.operating_hours} onOpenDetails={onOpenDetails}
    onReserve={() => router.push({ pathname: '/reservation/reservation', params: { stationId: String(station.id) } })}
    connectors={chargers.map((charger, index) => {
      const fee = charger.fee === null || charger.fee === '' ? NaN : Number(charger.fee);
      const power = charger.power_output === null || charger.power_output === '' ? NaN : Number(charger.power_output);
      return { id: String(charger.id), type: charger.connector_type, label: `Bay ${index + 1}`,
        powerKw: Number.isFinite(power) && power > 0 ? power : null, availability: charger.availability ?? charger.status,
        selected: charger.id === selectedChargerId,
        disabled: !(charger.can_start ?? charger.status === 'available'),
        onSelect: onSelectCharger ? () => onSelectCharger(charger.id) : undefined,
        notice: charger.booking ? <Text style={styles.secondary}>{charger.booking.mine ? 'Your reservation' : 'Reserved by another driver'}</Text> : undefined,
        price: <Text style={Number.isFinite(fee) && fee >= 0 ? styles.provider : styles.warning}>
          {Number.isFinite(fee) && fee >= 0 ? `MYR ${fee.toFixed(2)} / kWh` : 'Price not available'}
        </Text>,
      };
    })}>
    {showBookmark && <LocalBookmarkButton stationId={station.id} />}
    {children}
  </ChargerDetailsCard>;
}
