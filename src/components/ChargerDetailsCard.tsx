import React, { type ReactNode } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { chargerDetailsStyles as styles } from './ChargerDetailsStyles';

export type ChargerCardConnector = {
  id: string; type: string; label: string; powerKw: number | null; availability: string;
  price: ReactNode; notice?: ReactNode; selected?: boolean; disabled?: boolean; onSelect?: () => void;
};

export default function ChargerDetailsCard({ name, provider, address, operatingHours, connectors, notice, connectorNotice,
  onReserve, reserveDisabled = false, onOpenDetails, showSessionHistory = true, showConnectors = true, children }: {
  name: string; provider: string; address: string; operatingHours?: string;
  connectors: ChargerCardConnector[]; notice?: ReactNode; connectorNotice?: ReactNode;
  onReserve?: () => void; reserveDisabled?: boolean; onOpenDetails?: () => void;
  showSessionHistory?: boolean; showConnectors?: boolean; children?: ReactNode;
}) {
  return <View style={styles.content}>
    <Text style={styles.title}>{name}</Text>
    <Text style={styles.provider}>Provider: {provider}</Text>
    <Text style={styles.body}>{address}</Text>
    {!!operatingHours && <Text style={styles.secondary}>{operatingHours}</Text>}
    {showSessionHistory && <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/session_history')}>
      <Text style={styles.provider}>Session History →</Text>
    </TouchableOpacity>}
    {notice}
    {!!onReserve && <TouchableOpacity accessibilityRole="button" style={[styles.refresh, reserveDisabled && { opacity: 0.5 }]}
      disabled={reserveDisabled} onPress={onReserve}>
      <Text style={styles.provider}>Reserve for later</Text>
    </TouchableOpacity>}
    {showConnectors && <>
    <Text style={styles.heading}>Connectors ({connectors.length})</Text>
    {connectorNotice}
    <View style={styles.selector}>
      {connectors.map(connector => {
        const content = <>
          <MaterialIcons name="ev-station" size={22} color="#25632B" />
          <View style={styles.optionContent}>
            <Text style={styles.heading}>{connector.type}</Text>
            <Text style={styles.secondary}>{connector.label} · {connector.powerKw === null ? 'Power not supplied' : `${connector.powerKw} kW`}</Text>
            <Text style={styles.secondary}>{connector.availability}</Text>
            {connector.notice}
            {connector.price}
          </View>
        </>;
        return connector.onSelect ? <TouchableOpacity key={connector.id} accessibilityRole="radio"
          accessibilityLabel={`${connector.type}, ${connector.label}`}
          accessibilityState={{ checked: !!connector.selected }} disabled={connector.disabled} onPress={connector.onSelect}
          style={[styles.option, connector.selected && styles.selected]}>{content}</TouchableOpacity>
          : <View key={connector.id} style={styles.option}>{content}</View>;
      })}
    </View>
    {!connectors.length && <Text style={styles.body}>No connectors listed.</Text>}
    </>}
    {children}
    {!!onOpenDetails && <TouchableOpacity accessibilityRole="button" onPress={onOpenDetails} style={styles.refresh}>
      <Text style={styles.provider}>View charger details</Text>
    </TouchableOpacity>}
  </View>;
}
