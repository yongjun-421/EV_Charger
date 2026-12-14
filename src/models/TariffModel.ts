export type PriceType = 'ENERGY' | 'FLAT' | 'TIME' | 'PARKING_TIME';

export interface TariffRate {
  type: PriceType;
  price: number;
  billing_increment: string;
  tax_note?: string;
}

export interface ChargingTariff {
  id: string;
  name: string;
  currency: string;
  status: 'active' | 'upcoming' | 'expired';
  valid_from: string | null;
  valid_to: string | null;
  tax_note: string;
  elements: { label?: string; rates: TariffRate[]; conditions: string[] }[];
}

export interface TariffLocation {
  id: string;
  name: string;
  operator: string;
  address: string;
  latitude?: number;
  longitude?: number;
  last_updated: string;
  is_simulated?: boolean;
  synced_at?: string | null;
  stale?: boolean;
  warning?: string | null;
  connectors: {
    id: string;
    label: string;
    standard: string;
    power_kw: number | null;
    availability: 'available' | 'occupied' | 'unavailable' | 'unknown';
    tariffs: ChargingTariff[];
    queue_open?: boolean;
    charging_mine?: boolean;
    turn_active?: boolean;
    turn_mine?: boolean;
    waiting_count?: number;
    pricing_warning?: string | null;
    booking?: { mine: boolean; ends_at: string } | null;
  }[];
}

// This is our proposed mobile API format, not a raw OCPI payload.
// Reject incomplete prices instead of displaying an invented zero-price tariff.
export function parseTariffLocation(value: unknown): TariffLocation {
  const fail = (): never => { throw new Error('Invalid tariff response'); };
  const object = (v: unknown): Record<string, unknown> =>
    v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : fail();
  const text = (v: unknown): string => typeof v === 'string' && v.trim() ? v : fail();
  const list = (v: unknown): unknown[] => Array.isArray(v) ? v : fail();
  const number = (v: unknown): number => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fail();
  const date = (v: unknown): string => {
    const s = text(v);
    return /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s) && Number.isFinite(Date.parse(s)) ? s : fail();
  };
  const optionalDate = (v: unknown): string | null => v === null ? null : date(v);
  const option = <T extends string>(v: unknown, allowed: readonly T[]): T =>
    allowed.includes(v as T) ? v as T : fail();
  const root = object(value);
  const connectors = list(root.connectors).map(raw => {
    const c = object(raw);
    return {
      id: text(c.id), label: text(c.label), standard: text(c.standard), power_kw: c.power_kw === null ? null : number(c.power_kw),
      ...(c.queue_open === true ? { queue_open: true } : {}),
      ...(c.waiting_count != null ? { waiting_count: number(c.waiting_count) } : {}),
      ...(c.charging_mine === true ? { charging_mine: true } : {}),
      ...(c.turn_active === true ? { turn_active: true } : {}),
      ...(c.turn_mine === true ? { turn_mine: true } : {}),
      booking: c.booking == null ? null : (() => {
        const booking = object(c.booking);
        if (typeof booking.mine !== 'boolean') return fail();
        return { mine: booking.mine, ends_at: date(booking.ends_at) };
      })(),
      pricing_warning: c.pricing_warning == null ? null : text(c.pricing_warning),
      availability: option(c.availability, ['available', 'occupied', 'unavailable', 'unknown'] as const),
      tariffs: list(c.tariffs).map(rawTariff => {
        const t = object(rawTariff);
        const currency = text(t.currency);
        if (!/^[A-Z]{3}$/.test(currency)) fail();
        const elements = list(t.elements).map(rawElement => {
          const e = object(rawElement);
          const rates = list(e.rates).map(rawRate => {
            const r = object(rawRate);
            return {
              type: option(r.type, ['ENERGY', 'FLAT', 'TIME', 'PARKING_TIME'] as const),
              price: number(r.price), billing_increment: text(r.billing_increment),
              ...(r.tax_note === undefined ? {} : { tax_note: text(r.tax_note) }),
            };
          });
          if (!rates.length) fail();
          return { rates, conditions: list(e.conditions).map(text),
            ...(e.label === undefined ? {} : { label: text(e.label) }) };
        });
        if (!elements.length) fail();
        return {
          id: text(t.id), name: text(t.name), currency,
          status: option(t.status, ['active', 'upcoming', 'expired'] as const),
          valid_from: optionalDate(t.valid_from), valid_to: optionalDate(t.valid_to),
          tax_note: text(t.tax_note), elements,
        };
      }),
    };
  });
  if (new Set(connectors.map(c => c.id)).size !== connectors.length) fail();
  if (root.is_simulated !== undefined && typeof root.is_simulated !== 'boolean') fail();
  if (root.stale !== undefined && typeof root.stale !== 'boolean') fail();
  return {
    id: text(root.id), name: text(root.name), operator: text(root.operator), address: text(root.address),
    ...(root.latitude === undefined && root.longitude === undefined ? {} : (() => {
      if (typeof root.latitude !== 'number' || !Number.isFinite(root.latitude) || Math.abs(root.latitude) > 90
        || typeof root.longitude !== 'number' || !Number.isFinite(root.longitude) || Math.abs(root.longitude) > 180) return fail();
      return { latitude: root.latitude, longitude: root.longitude };
    })()),
    last_updated: date(root.last_updated), connectors,
    is_simulated: root.is_simulated as boolean | undefined,
    stale: root.stale as boolean | undefined,
    synced_at: root.synced_at === undefined ? undefined : optionalDate(root.synced_at),
    warning: root.warning == null ? null : text(root.warning),
  };
}
