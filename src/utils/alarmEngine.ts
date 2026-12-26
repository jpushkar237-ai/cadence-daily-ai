import type { RoutineBlock } from '../types';
import { formatDisplayTime, getAlarmTriggerHHMM, parseTimeToMinutes } from './time';

let audioCtx: AudioContext | null = null;
let activeLoopTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export async function unlockAlarmAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Brief silent tick to satisfy mobile autoplay policies
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

function playNotes(tone: 'chime' | 'pulse' | 'sunrise', volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  const now = ctx.currentTime;
  const vol = Math.max(0.08, Math.min(0.9, volume)) * 0.45;

  const scheduleTone = (freq: number, offset: number, duration: number, type: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + offset);
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(vol, now + offset + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + duration + 0.05);
  };

  if (tone === 'chime') {
    scheduleTone(523.25, 0, 0.55, 'sine');
    scheduleTone(659.25, 0.22, 0.55, 'sine');
    scheduleTone(783.99, 0.44, 0.75, 'triangle');
  } else if (tone === 'sunrise') {
    scheduleTone(392.0, 0, 0.7, 'sine');
    scheduleTone(493.88, 0.3, 0.7, 'sine');
    scheduleTone(587.33, 0.6, 0.9, 'sine');
    scheduleTone(783.99, 0.95, 1.0, 'sine');
  } else {
    scheduleTone(880, 0, 0.16, 'triangle');
    scheduleTone(880, 0.24, 0.16, 'triangle');
    scheduleTone(1046.5, 0.52, 0.28, 'triangle');
  }
}

export function previewAlarmSound(tone: 'chime' | 'pulse' | 'sunrise', volume = 0.75): void {
  playNotes(tone, volume);
}

export function startAlarmLoop(tone: 'chime' | 'pulse' | 'sunrise', volume = 0.8, vibrate = true): void {
  stopAlarmLoop();
  const ring = () => {
    playNotes(tone, volume);
    if (vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([260, 120, 260, 120, 420]);
      } catch {
        // Ignore unsupported vibration failures
      }
    }
  };
  ring();
  activeLoopTimer = window.setInterval(ring, 2600);
}

export function stopAlarmLoop(): void {
  if (activeLoopTimer !== null) {
    window.clearInterval(activeLoopTimer);
    activeLoopTimer = null;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(0);
    } catch {
      // ignore
    }
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendBrowserNotification(title: string, body: string, tag?: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration && 'showNotification' in registration) {
      await registration.showNotification(title, {
        body,
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: tag ?? 'cadence-alarm',
        requireInteraction: true,
      });
      return;
    }
    new Notification(title, {
      body,
      icon: '/icon.svg',
      tag: tag ?? 'cadence-alarm',
    });
  } catch {
    // Silent fallback when browser blocks notifications in certain frames
  }
}

export function isWakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export async function acquireWakeLock(): Promise<WakeLockSentinel | null> {
  if (!isWakeLockSupported()) return null;
  try {
    return await navigator.wakeLock.request('screen');
  } catch {
    return null;
  }
}

function escapeICS(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function toLocalICSStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
}

export function exportRoutineToICS(blocks: RoutineBlock[], planTitle = 'Cadence Daily Routine'): void {
  const now = new Date();
  const baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dtStamp = toLocalICSStamp(now);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cadence//AI Daily Routine//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICS(planTitle)}`,
  ];

  blocks
    .filter((b) => b.alarmEnabled)
    .forEach((block, index) => {
      const startMins = parseTimeToMinutes(block.startTime);
      const start = new Date(baseDate);
      start.setHours(Math.floor(startMins / 60), startMins % 60, 0, 0);
      const end = new Date(start.getTime() + block.durationMinutes * 60000);
      const lead = Math.max(0, block.alarmLeadMinutes);

      lines.push(
        'BEGIN:VEVENT',
        `UID:cadence-${block.id}-${index}@cadence.local`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${toLocalICSStamp(start)}`,
        `DTEND:${toLocalICSStamp(end)}`,
        'RRULE:FREQ=DAILY',
        `SUMMARY:${escapeICS(block.title)}`,
        `DESCRIPTION:${escapeICS(`${block.description}\n\nWhy: ${block.why}`)}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeICS(`Cadence Alarm: ${block.title}`)}`,
        lead === 0 ? 'TRIGGER:-PT0M' : `TRIGGER:-PT${lead}M`,
        'END:VALARM',
        'END:VEVENT'
      );
    });

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cadence-daily-alarms.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildAlarmSummaryText(blocks: RoutineBlock[], clockFormat: '12h' | '24h' = '12h'): string {
  return blocks
    .filter((b) => b.alarmEnabled)
    .map((b) => {
      const trigger = getAlarmTriggerHHMM(b.startTime, b.alarmLeadMinutes);
      const leadNote = b.alarmLeadMinutes > 0 ? ` (${b.alarmLeadMinutes}m before)` : '';
      return `${formatDisplayTime(trigger, clockFormat)}${leadNote} — ${b.title} [${b.category}]`;
    })
    .join('\n');
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

export function openAndroidClockAlarm(block: RoutineBlock): boolean {
  if (!isAndroidDevice()) return false;
  const trigger = getAlarmTriggerHHMM(block.startTime, block.alarmLeadMinutes);
  const [hStr, mStr] = trigger.split(':');
  const h = Number.parseInt(hStr ?? '7', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  const label = encodeURIComponent(`Cadence: ${block.title}`);
  const intentUrl = `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${h};i.android.intent.extra.alarm.MINUTES=${m};S.android.intent.extra.alarm.MESSAGE=${label};B.android.intent.extra.alarm.SKIP_UI=false;end`;
  window.location.href = intentUrl;
  return true;
}
