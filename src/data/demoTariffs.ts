import type { TariffLocation } from '../models/TariffModel';

// Fictional data for the mobile preview. No provider connection or payment occurs.
export const demoTariffLocation: TariffLocation = {
  id: 'demo-greencharge',
  name: 'Charger A',
  operator: 'Demo Charging Network',
  address: 'Sample station, Petaling Jaya',
  last_updated: '2026-10-28T00:00:00Z',
  connectors: [
    {
      id: 'demo-ccs2', label: 'Bay 1', standard: 'CCS2', power_kw: 50, availability: 'available',
      tariffs: [{
        id: 'DEMO-DC-001', name: 'Standard DC tariff', currency: 'MYR', status: 'active',
        valid_from: '2026-10-01T00:00:00+08:00', valid_to: null,
        tax_note: 'Demo prices include tax. No payment will be taken.',
        elements: [{
          rates: [
            { type: 'ENERGY', price: 0.50, billing_increment: 'Billed in 1 Wh increments' },
            { type: 'FLAT', price: 1, billing_increment: 'Charged once per session' },
          ],
          conditions: ['Applies all day.', 'Energy and session fees both apply.'],
        }],
      }],
    },
    {
      id: 'demo-type2', label: 'Bay 2', standard: 'Type 2', power_kw: 22, availability: 'occupied',
      tariffs: [{
        id: 'DEMO-AC-001', name: 'Standard AC tariff', currency: 'MYR', status: 'active',
        valid_from: '2026-10-01T00:00:00+08:00', valid_to: null,
        tax_note: 'Demo prices include tax. No payment will be taken.',
        elements: [{
          rates: [
            { type: 'ENERGY', price: 0.40, billing_increment: 'Billed in 1 Wh increments' },
            { type: 'TIME', price: 2, billing_increment: 'Charging time billed in 1 minute increments' },
          ],
          conditions: ['Applies all day.', 'Energy and charging-time fees both apply.'],
        }],
      }],
    },
    { id: 'demo-unavailable', label: 'Bay 3', standard: 'CCS2', power_kw: 100, availability: 'unavailable', tariffs: [] },
  ],
};
