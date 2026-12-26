import { BellRing, Check, Clock, X } from 'lucide-react';
import { CATEGORY_META } from '../data/options';
import type { TriggeredAlarm } from '../types';
import { formatDisplayTime } from '../utils/time';

interface ActiveAlarmOverlayProps {
  alarm: TriggeredAlarm;
  clockFormat: '12h' | '24h';
  onStartDone: () => void;
  onSnooze: (minutes: number) => void;
  onDismiss: () => void;
}

export function ActiveAlarmOverlay({
  alarm,
  clockFormat,
  onStartDone,
  onSnooze,
  onDismiss,
}: ActiveAlarmOverlayProps) {
  const meta = CATEGORY_META[alarm.category];

  return (
    <div className="alarm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="alarm-ring-heading">
      <div className="alarm-ring-card">
        <div className="radar-wrap" style={{ color: meta.color }}>
          <span className="radar-ring r1" />
          <span className="radar-ring r2" />
          <span className="radar-ring r3" />
          <div className="pulse-bell" style={{ background: meta.bg, color: meta.color }}>
            <BellRing size={38} />
          </div>
        </div>

        <div className="badge badge-muted" style={{ marginBottom: 12 }}>
          {alarm.isTest ? 'Test Alarm' : alarm.leadMinutes > 0 ? `Starts in ${alarm.leadMinutes} min` : 'Starting now'}
          {' · '}
          {meta.label}
        </div>

        <div className="alarm-ring-time tabular">{formatDisplayTime(alarm.startTime, clockFormat)}</div>
        <h2 id="alarm-ring-heading" className="alarm-ring-title">
          {alarm.title}
        </h2>
        <p className="alarm-ring-desc">{alarm.description}</p>

        <div className="alarm-ring-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onStartDone}>
            <Check size={18} /> {alarm.isTest ? 'Sounds great — stop test' : 'Mark started & stop alarm'}
          </button>

          {!alarm.isTest && (
            <div className="snooze-row">
              <button type="button" className="btn btn-secondary" onClick={() => onSnooze(5)}>
                <Clock size={15} /> Snooze 5 min
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => onSnooze(10)}>
                <Clock size={15} /> Snooze 10 min
              </button>
            </div>
          )}

          <button type="button" className="btn btn-soft" onClick={onDismiss}>
            <X size={15} /> Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
