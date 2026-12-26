export function parseTimeToMinutes(hhmm: string): number {
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number.parseInt(hRaw ?? '0', 10);
  const m = Number.parseInt(mRaw ?? '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return ((h % 24) + 24) % 24 * 60 + Math.max(0, Math.min(59, m));
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDisplayTime(hhmm: string, clockFormat: '12h' | '24h' = '12h'): string {
  const mins = parseTimeToMinutes(hhmm);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  if (clockFormat === '24h') {
    return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m}m`;
}

export function getEndTime(startHHMM: string, durationMinutes: number): string {
  return formatMinutesToHHMM(parseTimeToMinutes(startHHMM) + durationMinutes);
}

export function getAlarmTriggerHHMM(startHHMM: string, leadMinutes: number): string {
  return formatMinutesToHHMM(parseTimeToMinutes(startHHMM) - Math.max(0, leadMinutes));
}

export function getCurrentMinutesWithSeconds(date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;
}

export function getSecondsUntilNextHHMM(targetHHMM: string, now = new Date()): number {
  const targetMins = parseTimeToMinutes(targetHHMM);
  const target = new Date(now);
  target.setHours(Math.floor(targetMins / 60), targetMins % 60, 0, 0);
  let diffSec = Math.floor((target.getTime() - now.getTime()) / 1000);
  if (diffSec < 0) diffSec += 86400;
  return diffSec;
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

export function getGreeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Quiet hours';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Winding down';
}
