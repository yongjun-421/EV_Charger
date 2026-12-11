import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { cleanChargerCode, resolveChargerCode, chargerCodeError } from '../services/ChargerCodeService';

export function useChargerScanner(token: string | null, enabled: boolean) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const version = useRef(0);
  const request = useRef<AbortController | null>(null);
  const live = useRef({ token, enabled });
  live.current = { token, enabled };
  useEffect(() => {
    version.current++;
    pending.current = false;
    setBusy(false);
    setError('');
    return () => {
      version.current++;
      pending.current = false;
      request.current?.abort();
    };
  }, [token, enabled]);

  const open = async (value: unknown): Promise<boolean> => {
    if (!enabled || !live.current.enabled || token !== live.current.token || pending.current) return false;
    if (!token) { setError('Please sign in before opening a charger.'); return false; }
    let code: string;
    try { code = cleanChargerCode(value); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Enter a valid charger code.'); return false; }
    pending.current = true;
    setBusy(true); setError('');
    const current = ++version.current;
    const controller = new AbortController();
    request.current = controller;
    let opened = false;
    try {
      const charger = await resolveChargerCode(code, controller.signal);
      if (current !== version.current) return false;
      if (charger.source === 'local') router.push({ pathname: '/activate', params: { chargerId: charger.chargerId } });
      else router.push({ pathname: '/partnerCharger', params: {
        station: JSON.stringify(charger.station), connectorId: charger.connectorId ?? '',
      } });
      opened = true;
      return true;
    } catch (reason) {
      if (current === version.current) setError(chargerCodeError(reason));
      return false;
    } finally {
      if (current === version.current) {
        request.current = null;
        // Keep the camera paused during navigation. Returning to this tab resets it.
        if (!opened) { pending.current = false; setBusy(false); }
      }
    }
  };
  return { busy, error, open, reset: () => { if (!pending.current) setError(''); } };
}
