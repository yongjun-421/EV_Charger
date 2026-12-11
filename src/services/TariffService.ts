import apiClient from '../api/client';
import { demoTariffLocation } from '../data/demoTariffs';
import { parseTariffLocation, type TariffLocation } from '../models/TariffModel';

export type TariffSource = { mode: 'demo' } | { mode: 'api'; locationId: string };

export async function fetchTariffLocation(source: TariffSource): Promise<TariffLocation> {
  if (source.mode === 'demo') return parseTariffLocation(demoTariffLocation);
  if (!source.locationId.trim()) throw new Error('Select a station to view its tariff.');
  // Proposed backend contract: see docs/ocpi-mobile-tariffs.md.
  const response = await apiClient.get(`/roaming/locations/${encodeURIComponent(source.locationId)}/tariffs`);
  return parseTariffLocation(response.data.data);
}

export function tariffErrorMessage(error: unknown): string {
  const failure = error as { response?: { status?: number }; message?: string };
  if (failure?.response?.status === 401) return 'Your session has expired. Please sign in again.';
  if (failure?.response?.status === 404) return 'Tariff information is not available for this station yet.';
  if (failure?.message === 'Invalid tariff response') return 'The pricing information is incomplete. Please try again later.';
  if (failure?.response) return 'Pricing is temporarily unavailable. Please try again.';
  return 'Could not load pricing. Check your connection and try again.';
}
