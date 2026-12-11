import React from 'react';
import { Text, View } from 'react-native';
import type { PriceType, TariffLocation } from '../models/TariffModel';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';

const units: Record<PriceType, string> = {
  ENERGY: '/ kWh', FLAT: '/ session', TIME: '/ charging hour', PARKING_TIME: '/ parking hour',
};

export default function ChargerTariffPrices({ connector, compact = false }: {
  connector: TariffLocation['connectors'][number]; compact?: boolean;
}) {
  return <>
    {connector.tariffs.map(tariff => <View key={tariff.id} style={styles.rule}>
      {tariff.status !== 'active' && <Text style={styles.warning}>{tariff.status === 'upcoming' ? 'Upcoming prices' : 'Expired prices'}</Text>}
      {tariff.elements.map((element, index) => <View key={index} style={styles.rate}>
        {!!element.label && (!compact || element.label !== 'Standard price') && <Text style={styles.secondary}>{element.label}</Text>}
        <Text style={styles.provider}>{element.rates.map(rate => `${tariff.currency} ${rate.price.toLocaleString('en-MY', {
          minimumFractionDigits: 2, maximumFractionDigits: 6,
        })} ${units[rate.type]}`).join(' + ')}</Text>
      </View>)}
      {!compact && <Text style={styles.secondary}>Prices exclude VAT.</Text>}
    </View>)}
    {!connector.tariffs.length && <Text style={styles.warning}>Price not available</Text>}
    {!!connector.pricing_warning && <Text style={styles.warning}>{connector.pricing_warning}</Text>}
  </>;
}
