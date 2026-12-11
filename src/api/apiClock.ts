import { chargingFixError, type ChargingFix } from '../models/ChargingProximity';

// GPS and the charging display use the phone clock; session timestamps use the
// backend clock. Learn their difference without changing the age of GPS fixes.
export class ApiClock {
  private sample: { offset: number; receivedAt: number } | null = null;

  observe(date: unknown, startedAt: number, receivedAt: number): void {
    if (typeof date !== 'string') return;
    const serverTime = Date.parse(date), duration = receivedAt - startedAt;
    if (!Number.isFinite(serverTime) || !Number.isFinite(duration) || duration < 0 || duration > 5000) return;
    // HTTP Date has whole-second precision; use the middle of that second.
    this.sample = { offset: serverTime + 500 - (startedAt + receivedAt) / 2, receivedAt };
  }

  now(phoneNow = Date.now()): number {
    // Retain this alignment for elapsed-time displays between server responses.
    // GPS validation below still requires a recent sample.
    return phoneNow + (this.sample?.offset ?? 0);
  }

  chargingFix(fix: ChargingFix, now = Date.now()): ChargingFix {
    const error = chargingFixError(fix, now);
    if (error) throw Error(error);
    if (!this.sample || now < this.sample.receivedAt || now - this.sample.receivedAt > 60000) return fix;
    return { ...fix, timestamp: Math.round(fix.timestamp + this.sample.offset) };
  }
}
