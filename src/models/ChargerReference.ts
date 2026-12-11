export type ChargerReference = { source: 'local' | 'ocpi'; id: string };

export function chargerReference(value: unknown): ChargerReference | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (row.source !== 'local' && row.source !== 'ocpi') return null;
  if (typeof row.id !== 'string' && typeof row.id !== 'number') return null;
  if (typeof row.id === 'number' && (!Number.isSafeInteger(row.id) || row.id < 0)) return null;
  const id = String(row.id);
  if (!id.trim() || id.length > 255 || /[\x00-\x1f]/.test(id)
    || row.source === 'local' && !/^[1-9]\d*$/.test(id)) return null;
  return { source: row.source, id };
}
