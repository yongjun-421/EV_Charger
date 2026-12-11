import { useEffect, useRef, useState } from 'react';
import { ChargingRecord, getChargingHistory } from '../services/ChargingRecordsService';

type State = { owner: string | null; rows: ChargingRecord[]; next: string | null; loading: boolean; loadingMore: boolean; error: string };
const empty = (owner: string | null): State => ({ owner, rows: [], next: null, loading: false, loadingMore: false, error: '' });
export function useChargingHistory(accountKey: string | null, focused: boolean) {
  const [state, setState] = useState<State>(empty(null));
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    const run = ++generation.current;
    busy.current = false;
    if (!accountKey) { setState(empty(null)); return; }
    if (!focused) return;
    busy.current = true;
    setState(previous => ({ ...(previous.owner === accountKey ? previous : empty(accountKey)), loading: true, loadingMore: false, error: '' }));
    getChargingHistory().then(page => {
      if (generation.current === run) setState({ ...empty(accountKey), rows: page.data, next: page.next_cursor });
    }).catch(() => {
      if (generation.current === run) setState(previous => ({ ...previous, loading: false, error: 'Could not refresh charging history. Pull down to retry. Saved entries may be out of date.' }));
    }).finally(() => { if (generation.current === run) busy.current = false; });
    return () => { generation.current++; busy.current = false; };
  }, [accountKey, focused, revision]);
  const loadMore = async () => {
    if (!focused || !accountKey || state.owner !== accountKey || !state.next || busy.current) return;
    const run = generation.current;
    busy.current = true; setState(previous => ({ ...previous, loadingMore: true, error: '' }));
    try {
      const page = await getChargingHistory(state.next);
      if (generation.current !== run) return;
      setState(previous => ({ ...previous, rows: [...previous.rows, ...page.data.filter(row => !previous.rows.some(s => s.id === row.id))], next: page.next_cursor, loadingMore: false }));
    } catch {
      if (generation.current === run) setState(previous => ({ ...previous, loadingMore: false, error: 'Could not load older sessions. Tap Load more to retry.' }));
    } finally { if (generation.current === run) busy.current = false; }
  };
  return { ...(state.owner === accountKey ? state : { ...empty(accountKey), loading: !!accountKey }),
    refresh: () => setRevision(value => value + 1), loadMore };
}
