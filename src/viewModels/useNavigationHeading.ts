import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { compassHeading, headingDifference, travelHeading, type HeadingFix } from '../models/NavigationHeading';

export function useNavigationHeading(fix: HeadingFix | null | undefined, enabled: boolean) {
  const [compass, setCompass] = useState<number | null>(null);
  const [, refresh] = useState(0);
  useEffect(() => {
    let alive = true;
    let subscription: Location.LocationSubscription | undefined;
    let last: { value: number; time: number } | null = null;
    setCompass(null);
    if (!enabled) return;
    const start = async () => {
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!alive || !permission.granted) return;
        subscription = await Location.watchHeadingAsync(reading => {
          if (!alive) return;
          const value = compassHeading(reading);
          if (value === null) { last = null; setCompass(null); return; }
          const now = Date.now();
          if (last && (now - last.time < 100 || Math.abs(headingDifference(last.value, value)) < 3)) return;
          last = { value, time: now };
          setCompass(value);
        }, () => { if (alive) { last = null; setCompass(null); } });
        if (!alive) subscription.remove();
      } catch { if (alive) setCompass(null); }
    };
    void start();
    return () => { alive = false; subscription?.remove(); };
  }, [enabled]);
  useEffect(() => {
    if (!enabled || travelHeading(fix) === null) return;
    // A stopped position watcher must not leave an old driving direction overriding the compass.
    const timer = setTimeout(() => refresh(value => value + 1), Math.max(1, 5001 - (Date.now() - fix!.timestamp!)));
    return () => clearTimeout(timer);
  }, [fix, enabled]);
  const moving = enabled ? travelHeading(fix) : null;
  return { heading: enabled ? moving ?? compass : null, moving: moving !== null };
}
