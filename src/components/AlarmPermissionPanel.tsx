import { useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  Check,
  Copy,
  Info,
  Play,
  Smartphone,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import type { AlarmPermissions, AppSettings, RoutineBlock } from '../types';
import {
  buildAlarmSummaryText,
  exportRoutineToICS,
  isAndroidDevice,
  isWakeLockSupported,
  previewAlarmSound,
} from '../utils/alarmEngine';

interface AlarmPermissionPanelProps {
  blocks: RoutineBlock[];
  planTitle: string;
  permissions: AlarmPermissions;
  settings: AppSettings;
  onClose: () => void;
  onRequestNotifications: () => Promise<void>;
  onUnlockSound: () => Promise<void>;
  onToggleWakeLock: () => Promise<void>;
  onToggleVibration: () => void;
  onChangeSound: (tone: AlarmPermissions['alarmSound']) => void;
  onChangeVolume: (vol: number) => void;
  onTriggerTestAlarm: () => void;
  onToast: (msg: string) => void;
}

export function AlarmPermissionPanel({
  blocks,
  planTitle,
  permissions,
  settings,
  onClose,
  onRequestNotifications,
  onUnlockSound,
  onToggleWakeLock,
  onToggleVibration,
  onChangeSound,
  onChangeVolume,
  onTriggerTestAlarm,
  onToast,
}: AlarmPermissionPanelProps) {
  const [copied, setCopied] = useState(false);
  const enabledCount = blocks.filter((b) => b.alarmEnabled).length;
  const wakeLockSupported = isWakeLockSupported();
  const android = isAndroidDevice();

  const handleCopySchedule = async () => {
    const text = buildAlarmSummaryText(blocks, settings.clockFormat);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onToast('Alarm schedule copied to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('Could not copy automatically — please try exporting .ics');
    }
  };

  const handleExportICS = () => {
    if (enabledCount === 0) {
      onToast('Enable at least one block alarm first');
      return;
    }
    exportRoutineToICS(blocks, planTitle);
    onToast(`Exported ${enabledCount} daily alarms to .ics calendar file`);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Phone &amp; Alarm Permissions</h2>
            <p className="modal-subtitle">
              {enabledCount} alarm{enabledCount === 1 ? '' : 's'} currently armed for your routine
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="section-heading" style={{ marginTop: 0 }}>
          Live Browser &amp; Device Permissions
        </div>

        <div className="permission-preview-box" style={{ marginBottom: 14 }}>
          <div className="permission-row" style={{ paddingTop: 2 }}>
            <div className="permission-info">
              <div className="permission-icon">
                <Bell size={17} />
              </div>
              <div>
                <div className="permission-title">Notifications</div>
                <div className="permission-desc">
                  {permissions.notifications === 'granted'
                    ? 'Granted — alerts appear when routine blocks trigger.'
                    : permissions.notifications === 'denied'
                      ? 'Blocked in browser/phone settings. Allow notifications in site info.'
                      : permissions.notifications === 'unsupported'
                        ? 'Not supported in this browser — use Calendar sync below.'
                        : 'Grant permission so your phone can buzz and alert you.'}
                </div>
              </div>
            </div>
            {permissions.notifications === 'granted' ? (
              <span className="badge badge-success">
                <Check size={12} /> On
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void onRequestNotifications()}
                disabled={permissions.notifications === 'unsupported'}
              >
                Allow
              </button>
            )}
          </div>

          <div className="permission-row">
            <div className="permission-info">
              <div className="permission-icon">
                <Volume2 size={17} />
              </div>
              <div>
                <div className="permission-title">Alarm Audio</div>
                <div className="permission-desc">
                  {permissions.soundUnlocked
                    ? 'Audio engine unlocked and ready to ring.'
                    : 'Tap once to satisfy mobile browser sound policies.'}
                </div>
              </div>
            </div>
            {permissions.soundUnlocked ? (
              <span className="badge badge-success">
                <Check size={12} /> Ready
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void onUnlockSound()}
              >
                Unlock
              </button>
            )}
          </div>

          <div className="permission-row">
            <div className="permission-info">
              <div className="permission-icon">
                <Sun size={17} />
              </div>
              <div>
                <div className="permission-title">Keep Screen Awake</div>
                <div className="permission-desc">
                  {wakeLockSupported
                    ? 'Optional Wake Lock so alarms keep ticking while Cadence stays open.'
                    : 'Not supported on this browser.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className={`toggle ${permissions.wakeLockEnabled ? 'on' : ''}`}
              onClick={() => void onToggleWakeLock()}
              disabled={!wakeLockSupported}
              aria-label="Toggle keep screen awake"
            >
              <span className="toggle-thumb" />
            </button>
          </div>

          <div className="permission-row" style={{ paddingBottom: 2 }}>
            <div className="permission-info">
              <div className="permission-icon">
                <Smartphone size={17} />
              </div>
              <div>
                <div className="permission-title">Vibration Feedback</div>
                <div className="permission-desc">Buzzes supported phones during active alarms.</div>
              </div>
            </div>
            <button
              type="button"
              className={`toggle ${permissions.vibrationEnabled ? 'on' : ''}`}
              onClick={onToggleVibration}
              aria-label="Toggle vibration"
            >
              <span className="toggle-thumb" />
            </button>
          </div>
        </div>

        <div className="section-heading">Alarm Tone &amp; Volume</div>
        <div className="tone-grid">
          {(
            [
              { id: 'chime', label: 'Warm Chime' },
              { id: 'sunrise', label: 'Sunrise' },
              { id: 'pulse', label: 'Crisp Pulse' },
            ] as const
          ).map((tone) => (
            <button
              key={tone.id}
              type="button"
              className={`tone-btn ${permissions.alarmSound === tone.id ? 'active' : ''}`}
              onClick={() => {
                onChangeSound(tone.id);
                previewAlarmSound(tone.id, settings.alarmVolume);
              }}
            >
              <Play size={14} />
              <span>{tone.label}</span>
            </button>
          ))}
        </div>

        <div className="field" style={{ marginBottom: 14 }}>
          <label htmlFor="volume-slider">
            <span>Alarm volume</span>
            <span className="tabular">{Math.round(settings.alarmVolume * 100)}%</span>
          </label>
          <input
            id="volume-slider"
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.alarmVolume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            style={{ accentColor: 'var(--ink)' }}
          />
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ width: '100%', marginBottom: 8 }}
          onClick={() => {
            onTriggerTestAlarm();
            onClose();
          }}
        >
          <BellRing size={16} /> Test Alarm in 5 Seconds
        </button>

        <div className="section-heading">Native Phone Alarms (When Browser Is Closed)</div>
        <div className="note-callout" style={{ marginBottom: 12 }}>
          <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            iPhone &amp; Android browsers do not let any website silently add OS Clock alarms without an
            extra tap. Export your daily <strong>.ics calendar</strong> once — it creates repeating native
            phone alerts that fire even when your screen is locked and browser is closed.
            {android
              ? ' On Android, you can also tap the clock icon on any block to send it straight into Google Clock.'
              : ''}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={handleExportICS}>
            <CalendarPlus size={16} /> Export .ics Alarms
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void handleCopySchedule()}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied!' : 'Copy Schedule'}
          </button>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-soft" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
