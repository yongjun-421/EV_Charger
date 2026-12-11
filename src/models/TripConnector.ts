export type TripConnectorStandard = 'CCS2' | 'TYPE2' | 'CHADEMO';

export function tripConnectorStandard(value: unknown): TripConnectorStandard | null {
  if (typeof value !== 'string') return null;
  switch (value.toUpperCase().replace(/[^A-Z0-9]/g, '')) {
    case 'CCS': case 'CCS2': case 'COMBO2': case 'IEC62196T2COMBO': return 'CCS2';
    case 'TYPE2': case 'IEC62196T2': return 'TYPE2';
    case 'CHADEMO': return 'CHADEMO';
    default: return null;
  }
}
export function compatibleTripStandards(vehicleType: unknown): TripConnectorStandard[] {
  const standard = tripConnectorStandard(vehicleType);
  return standard === 'CCS2' ? ['CCS2', 'TYPE2'] : standard ? [standard] : [];
}
export const tripConnectorLabel = (standard: TripConnectorStandard) => ({ CCS2: 'CCS2', TYPE2: 'Type 2', CHADEMO: 'CHAdeMO' })[standard];
