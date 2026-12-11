import { useEffect, useState } from 'react';
import { ChargingVehicle, getChargingVehicles } from '../services/ChargingVehicleService';

export function useChargingVehicles(owner: string | null, focused: boolean, preferredId?: number) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ owner: null as string | null, rows: [] as ChargingVehicle[], selectedId: null as number | null,
    loading: true, error: '' });
  useEffect(() => {
    if (!owner) { setState({ owner: null, rows: [], selectedId: null, loading: false, error: '' }); return; }
    if (!focused) return;
    let alive = true;
    setState(previous => ({ ...previous, owner, rows: previous.owner === owner ? previous.rows : [],
      selectedId: previous.owner === owner ? previous.selectedId : null, loading: true, error: '' }));
    getChargingVehicles().then(rows => {
      if (alive) setState(previous => ({ owner, rows, selectedId: rows.some(v => v.id === previous.selectedId) ? previous.selectedId
        : rows.some(v => v.id === preferredId) ? preferredId! : null,
        loading: false, error: '' }));
    }).catch(() => {
      if (alive) setState(previous => ({ ...previous, loading: false, error: 'Could not load your vehicles. Tap Retry vehicles.' }));
    });
    return () => { alive = false; };
  }, [owner, focused, revision, preferredId]);
  const current = state.owner === owner ? state : { owner, rows: [], selectedId: null, loading: !!owner, error: '' };
  const selected = current.rows.find(v => v.id === current.selectedId) ?? null;
  const blockReason = !owner ? 'Please sign in to select a vehicle.' : !focused || current.loading ? 'Loading your vehicles…'
    : current.error || (!current.rows.length ? 'Add a vehicle before starting charging.' : !selected ? 'Choose the vehicle you are charging.' : null);
  return { ...current, selected, blockReason,
    select: (id: number) => setState(previous => previous.owner === owner && previous.rows.some(v => v.id === id)
      ? { ...previous, selectedId: id } : previous),
    refresh: () => setRevision(value => value + 1),
  };
}
