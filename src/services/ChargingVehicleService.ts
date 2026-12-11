import apiClient from '../api/client';

export type ChargingVehicle = { id: number; name: string; licensePlate: string; isDefault: boolean };
export async function getChargingVehicles(): Promise<ChargingVehicle[]> {
  const response = await apiClient.get('/vehicles');
  const rows = response.data.data;
  if (!Array.isArray(rows)) throw new Error('Invalid vehicle list');
  const vehicles = rows.map(row => {
    if (!row || !Number.isSafeInteger(row.id) || row.id <= 0 || typeof row.license_plate !== 'string' || !row.license_plate.trim()) {
      throw new Error('Invalid vehicle information');
    }
    const name = [row.model?.brand?.name, row.model?.name].filter(value => typeof value === 'string' && value.trim()).join(' ');
    return { id: row.id, name: name || 'Vehicle', licensePlate: row.license_plate,
      isDefault: row.is_default === true || row.is_default === 1 };
  });
  if (new Set(vehicles.map(v => v.id)).size !== vehicles.length) throw new Error('Duplicate vehicle information');
  return vehicles;
}
