type Preview = { key: string; source: 'local' | 'ocpi'; id: string; name: string; connector: string;
  startsAt: number; endsAt: number; active: boolean };

function localTime(date: unknown, time: unknown): number {
  if (typeof date !== 'string' || typeof time !== 'string') return NaN;
  const clock = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!clock || +clock[1] > 23 || +clock[2] > 59 || +(clock[3] ?? 0) > 59) return NaN;
  let year: number, month: number, day: number;
  const calendar = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (calendar) [year,month,day] = calendar.slice(1).map(Number);
  else {
    const value = new Date(date);
    if (!Number.isFinite(value.getTime())) return NaN;
    year = value.getFullYear(); month = value.getMonth()+1; day = value.getDate();
  }
  const value = new Date(year,month-1,day,+clock[1],+clock[2],+(clock[3] ?? 0));
  return value.getFullYear() === year && value.getMonth() === month-1 && value.getDate() === day ? value.getTime() : NaN;
}

export function upcomingHomeReservations(local: any[], partner: any[], now = Date.now()): Preview[] {
  const rows: Preview[] = [];
  for (const booking of local) {
    if (!booking || !['upcoming','reserved','scheduled'].includes(String(booking.status).toLowerCase())
      || !Number.isSafeInteger(Number(booking.id)) || Number(booking.id) <= 0) continue;
    const startsAt = localTime(booking.date,booking.start_time), endsAt = localTime(booking.date,booking.end_time);
    if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= now || endsAt <= startsAt) continue;
    rows.push({key:`local:${booking.id}`,source:'local',id:String(booking.id),name:booking.charger?.station?.name || 'Local charger',
      connector:booking.charger?.connector_type || '',startsAt,endsAt,active:startsAt<=now});
  }
  for (const booking of partner) {
    if (!booking || !['scheduled','active'].includes(booking.status) || typeof booking.id !== 'string' || !booking.id) continue;
    const startsAt = Date.parse(booking.starts_at), endsAt = Date.parse(booking.ends_at);
    if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= now || endsAt <= startsAt) continue;
    rows.push({key:`ocpi:${booking.id}`,source:'ocpi',id:booking.id,name:booking.station?.name || 'Partner charger',
      connector:booking.connector || '',startsAt,endsAt,active:startsAt<=now});
  }
  return rows.sort((a,b)=>a.startsAt-b.startsAt || a.key.localeCompare(b.key)).slice(0,3);
}
