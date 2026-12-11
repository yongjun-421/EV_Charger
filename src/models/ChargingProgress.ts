import type { DemoSession } from '../services/RoamingSessionService';

// Meter and battery values only change with server readings. The clock can tick locally
// while charging is confirmed, but freezes at the last reading when refresh fails.
export function chargingProgress(session: DemoSession, now: number, stale = false) {
  const live = session.status === 'active' && !stale && !session.warning;
  const start = session.started_at ? Date.parse(session.started_at) : NaN;
  const reading = session.ended_at || session.updated_at || session.started_at;
  const finish = live ? now : reading ? Date.parse(reading) : NaN;
  const seconds = Number.isFinite(start) && Number.isFinite(finish) ? Math.max(0, Math.floor((finish - start) / 1000)) : null;
  const duration = seconds === null ? '—' : [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  const battery = session.battery ?? null;
  const target = battery?.target_percent ?? 100;
  return { live, duration, battery, full: battery?.percent === 100,
    percent: battery ? `${battery.percent.toFixed(1)}%` : '—%',
    remaining: battery ? target < 100
      ? battery.percent >= target ? `Target ${target}% reached` : `${Math.max(0, target - battery.percent).toFixed(1)}% left to target ${target}%`
      : battery.remaining_percent === 0 ? 'Battery full' : `${battery.remaining_percent.toFixed(1)}% left to full` : 'Battery reading unavailable',
  };
}
