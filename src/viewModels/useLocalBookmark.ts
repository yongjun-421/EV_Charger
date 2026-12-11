import { useEffect, useRef, useState } from 'react';
import { StationService } from '../services/StationService';

export function useLocalBookmark(stationId: string, memberId: number | null, owner: string | null, focused: boolean) {
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([owner, memberId, stationId]);
  const validStation = Number.isSafeInteger(Number(stationId)) && Number(stationId) > 0;
  const signedIn = !!owner && memberId !== null && Number.isSafeInteger(memberId) && memberId > 0;
  const [state, setState] = useState({ key: '', id: null as number | null, loading: true, saving: false, error: '' });
  const version = useRef(0), pending = useRef(false);
  const live = useRef({ key, focused }); live.current = { key, focused };
  const savedId = (data: any): number | null => {
    if (data === null) return null;
    if (!data || !Number.isSafeInteger(data.id) || data.id <= 0 || Number(data.station_id) !== Number(stationId)
      || Number(data.member_id) !== memberId) throw Error('Invalid local bookmark response');
    return data.id;
  };
  useEffect(() => {
    const request = ++version.current; pending.current = false;
    if (!signedIn || !validStation || !focused) return;
    setState({ key, id: null, loading: true, saving: false, error: '' });
    StationService.getBookmarkStatus(memberId!, stationId).then(response => {
      const id = savedId(response.data);
      if (version.current === request) setState({ key, id, loading: false, saving: false, error: '' });
    }).catch(() => {
      if (version.current === request) setState({ key, id: null, loading: false, saving: false,
        error: 'Could not check this bookmark. Tap Retry bookmark.' });
    });
    return () => { version.current++; pending.current = false; };
  }, [key, focused, revision]);
  const current = state.key === key ? state : { key, id: null, loading: signedIn && validStation, saving: false, error: '' };
  return { ...current, signedIn,
    refresh: () => setRevision(value => value + 1),
    toggle: async () => {
      if (!signedIn || !validStation || !focused || !live.current.focused || live.current.key !== key
        || current.loading || current.error || pending.current) return;
      pending.current = true; const request = ++version.current;
      setState(previous => ({ ...previous, saving: true, error: '' }));
      try {
        let id: number | null = null;
        if (current.id !== null) await StationService.removeBookmark(current.id);
        else {
          const response = await StationService.addBookmark(Number(stationId));
          id = savedId(response.data);
          if (id === null) throw Error('The bookmark was not saved');
        }
        if (request === version.current) setState({ key, id, loading: false, saving: false, error: '' });
      } catch {
        if (request === version.current) setState(previous => ({ ...previous, saving: false,
          error: 'Could not update this bookmark. Tap Retry bookmark and try again.' }));
      } finally { if (request === version.current) pending.current = false; }
    },
  };
}
