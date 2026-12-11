import React from 'react';
import { Text, View } from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import type { ChargingVehicle } from '../services/ChargingVehicleService';

export default function VehicleDropdown({ vehicles, selectedId, onSelect, disabled = false }: {
  vehicles: ChargingVehicle[]; selectedId: number | null; onSelect: (id: number) => void; disabled?: boolean;
}) {
  const data = vehicles.map(vehicle => ({ value: vehicle.id, label: `${vehicle.name} · ${vehicle.licensePlate}`,
    name: vehicle.name, plate: vehicle.licensePlate }));
  return <Dropdown accessibilityLabel="Choose vehicle" mode="modal" data={data} labelField="label" valueField="value"
    value={selectedId} disable={disabled || !data.length} placeholder="Select your vehicle" maxHeight={320}
    onChange={item => onSelect(item.value)}
    style={{ minHeight: 56, borderWidth: 1, borderColor: '#CAD8CC', borderRadius: 12, paddingHorizontal: 14 }}
    selectedTextStyle={{ fontSize: 16, color: '#183D20' }} placeholderStyle={{ fontSize: 16, color: '#606C62' }}
    renderItem={item => <View style={{ padding: 16, gap: 5 }}>
      <Text style={{ fontSize: 16, color: '#183D20', fontWeight: '600' }}>{item.name}</Text>
      <Text style={{ fontSize: 15, color: '#606C62' }}>{item.plate}</Text>
    </View>} />;
}
