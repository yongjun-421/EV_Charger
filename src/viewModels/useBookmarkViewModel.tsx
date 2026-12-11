import { useState, useEffect, useRef } from 'react';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '~/context/AuthContext';
import { BookmarkService } from '../services/BookmarkService';

export const useBookmarkViewModel = () => {
    const { user, token } = useAuth();
    const focused = useIsFocused();
    const owner = user && token ? token : null;
    const [revision, setRevision] = useState(0);
    const removing = useRef(new Set<number>());
    const liveOwner = useRef(owner); liveOwner.current = owner;
    const [state, setState] = useState({ owner: null as string | null, bookmarks: [] as any[], isLoading: false, error: '' });
    useEffect(() => {
        if (!owner) { setState({ owner: null, bookmarks: [], isLoading: false, error: '' }); return; }
        if (!focused) return;
        let alive = true;
        setState(previous => ({ owner, bookmarks: previous.owner === owner ? previous.bookmarks : [], isLoading: true, error: '' }));
        BookmarkService.getBookmarks().then(response => {
            if (!Array.isArray(response.data)) throw new Error('Invalid bookmark list');
            if (alive) setState({ owner, bookmarks: response.data.filter(item => item.station || item.source === 'ocpi'), isLoading: false, error: '' });
        }).catch(() => {
            if (alive) setState(previous => ({ ...previous, isLoading: false, error: 'Could not refresh bookmarks. Pull down or tap Retry.' }));
        });
        return () => { alive = false; };
    }, [owner, focused, revision]);
    return {
        state: state.owner === owner ? state : { bookmarks: [], isLoading: !!owner, error: '' },
        actions: {
            refresh: () => setRevision(value => value + 1),
            navigateToStation: (stationId: number) => router.push({ pathname: '/station', params: { stationId } }),
            navigateToBookmark: bookmark => { const link = BookmarkService.destination(bookmark); if (link) router.push(link); },
            remove: async (id: number) => {
                if (!owner || removing.current.has(id)) return;
                removing.current.add(id);
                try {
                    await BookmarkService.remove(id);
                    if (liveOwner.current === owner) setState(previous => ({ ...previous, bookmarks: previous.bookmarks.filter(item => item.id !== id) }));
                } catch {
                    if (liveOwner.current === owner) setState(previous => ({ ...previous, error: 'Could not remove the bookmark. Try again.' }));
                } finally { removing.current.delete(id); }
            },
        },
    };
};
