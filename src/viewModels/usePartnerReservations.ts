import { useEffect, useRef, useState } from 'react';
import { PartnerReservationService, reservationError, type PartnerReservation } from '../services/PartnerReservationService';

export function usePartnerReservations(owner: string | null, focused: boolean) {
  const [state,setState] = useState({ owner: null as string | null, rows: [] as PartnerReservation[], loading: false, error: '', hasMore: false, page: 1, busy: '' });
  const version = useRef(0), pending = useRef(false);
  const live = useRef({ owner, focused }); live.current = { owner, focused };
  const [revision,setRevision] = useState(0);
  useEffect(() => {
    const request = ++version.current; pending.current = false;
    if (!owner) { setState({ owner:null,rows:[],loading:false,error:'',hasMore:false,page:1,busy:'' }); return; }
    if (!focused) return;
    setState(previous => ({ ...previous, owner, rows: previous.owner === owner ? previous.rows : [], loading:true,error:'',busy:'' }));
    PartnerReservationService.list().then(data => {
      if (version.current === request) setState({ owner,rows:data.rows,loading:false,error:'',hasMore:data.hasMore,page:1,busy:'' });
    }).catch(reason => { if (version.current === request) setState(previous => ({ ...previous,loading:false,error:reservationError(reason) })); });
    return () => { version.current++; pending.current = false; };
  },[owner,focused,revision]);
  const current = state.owner === owner ? state : { ...state,rows:[],loading:!!owner,error:'',busy:'' };
  const allowed = () => owner && focused && live.current.owner === owner && live.current.focused && !pending.current && !current.loading;
  return { ...current, refresh: () => { if (!pending.current) setRevision(value => value + 1); },
    cancel: async (id: string) => {
      if (!allowed()) return;
      pending.current = true; const request = ++version.current;
      setState(previous => ({ ...previous,busy:id,error:'' }));
      try {
        const booking = await PartnerReservationService.cancel(id);
        if (version.current === request) setState(previous => ({ ...previous,rows:previous.rows.map(row=>row.id===id?booking:row),busy:'' }));
      } catch(reason) { if(version.current===request) setState(previous=>({...previous,busy:'',error:reservationError(reason)})); }
      finally { if(version.current===request) pending.current=false; }
    },
    loadMore: async () => {
      if (!allowed() || !current.hasMore) return;
      pending.current=true; const request=++version.current;
      setState(previous=>({...previous,loading:true,error:''}));
      try {
        const result=await PartnerReservationService.list(current.page+1);
        if(version.current===request) setState(previous=>({...previous,loading:false,page:current.page+1,hasMore:result.hasMore,
          rows:[...previous.rows,...result.rows.filter(row=>!previous.rows.some(old=>old.id===row.id))]}));
      } catch(reason) { if(version.current===request) setState(previous=>({...previous,loading:false,error:reservationError(reason)})); }
      finally { if(version.current===request) pending.current=false; }
    },
  };
}
