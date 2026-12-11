import { useEffect, useRef, useState } from 'react';
import { BookmarkService } from '../services/BookmarkService';

export function usePartnerBookmark(locationId: string, owner: string | null, focused: boolean) {
  const [revision, setRevision] = useState(0);
  const key = `${owner}:${locationId}`;
  const [state, setState] = useState({ key: '', id: null as number | null, loading: true, saving: false, error: '' });
  const version = useRef(0), pending = useRef(false);
  const live = useRef({ key, focused }); live.current = { key, focused };
  useEffect(() => {
    const current = ++version.current;
    pending.current = false;
    if (!owner || !focused) return;
    setState({ key, id: null, loading: true, saving: false, error: '' });
    BookmarkService.partnerStatus(locationId).then(response => {
      if (!Number.isSafeInteger(response.data?.id) || response.data.id <= 0) throw new Error('Invalid bookmark');
      if (current === version.current) setState({ key, id: response.data.id, loading: false, saving: false, error: '' });
    }).catch(reason => {
      if (current === version.current) setState({ key, id: null, loading: false, saving: false,
        error: reason?.response?.status === 404 ? '' : 'Could not check this bookmark. Try again.' });
    });
    return () => { version.current++; pending.current = false; };
  }, [owner, focused, locationId, revision]);
  const current = state.key === key ? state : { ...state, id: null, loading: true, saving: false, error: '' };
  return { ...current, signedIn: !!owner,
    refresh: () => setRevision(value => value + 1),
    toggle: async () => {
      if (!owner || !focused || !live.current.focused || live.current.key !== key || current.loading || current.error || pending.current) return;
      pending.current = true; const request = ++version.current;
      setState(previous => ({ ...previous, saving: true, error: '' }));
      try {
        const response = current.id ? await BookmarkService.remove(current.id) : await BookmarkService.addPartner(locationId);
        if (!current.id && (!Number.isSafeInteger(response.data?.id) || response.data.id <= 0)) throw new Error('Invalid bookmark');
        if (request === version.current) setState({ key, id: current.id ? null : response.data.id, loading: false, saving: false, error: '' });
      } catch {
        if (request === version.current) setState(previous => ({ ...previous, saving: false, error: 'Could not update this bookmark. Refresh and try again.' }));
      } finally { if (request === version.current) pending.current = false; }
    },
  };
}
