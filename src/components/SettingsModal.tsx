import { RotateCcw, Sparkles, X } from 'lucide-react';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdate: (next: AppSettings) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onUpdate, onResetAll, onClose }: SettingsModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Preferences &amp; AI Engine</h2>
            <p className="modal-subtitle">Everything is saved locally on your device.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="section-heading" style={{ marginTop: 0 }}>
          Display &amp; Alarms
        </div>

        <div className="switch-row">
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Time format</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              Applies to the timeline, live clock, and exported summaries
            </div>
          </div>
          <select
            className="select"
            style={{ width: 120, height: 36, fontSize: '0.84rem' }}
            value={settings.clockFormat}
            onChange={(e) =>
              onUpdate({ ...settings, clockFormat: e.target.value as AppSettings['clockFormat'] })
            }
          >
            <option value="12h">12-hour</option>
            <option value="24h">24-hour</option>
          </select>
        </div>

        <div className="switch-row">
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Default alarm lead time</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              Used when generating or adding new routine blocks
            </div>
          </div>
          <select
            className="select"
            style={{ width: 140, height: 36, fontSize: '0.84rem' }}
            value={settings.defaultLeadMinutes}
            onChange={(e) =>
              onUpdate({ ...settings, defaultLeadMinutes: Number(e.target.value) })
            }
          >
            <option value={0}>At start</option>
            <option value={5}>5 min before</option>
            <option value={10}>10 min before</option>
            <option value={15}>15 min before</option>
          </select>
        </div>

        <div className="switch-row">
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Auto-arm alarms on regenerate</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              Automatically enable alarms whenever AI rebuilds your routine
            </div>
          </div>
          <button
            type="button"
            className={`toggle ${settings.autoSetAlarmsOnGenerate ? 'on' : ''}`}
            onClick={() =>
              onUpdate({
                ...settings,
                autoSetAlarmsOnGenerate: !settings.autoSetAlarmsOnGenerate,
              })
            }
            aria-label="Toggle auto-arm alarms"
          >
            <span className="toggle-thumb" />
          </button>
        </div>

        <div className="section-heading">Optional Live Gemini AI Key</div>
        <div className="note-callout" style={{ marginBottom: 12 }}>
          <Sparkles size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Cadence works instantly offline with its built-in smart planner engine. If you want live
            freeform Gemini LLM routines, paste your own Gemini API key below (stored only in this
            browser’s localStorage).
          </span>
        </div>

        <div className="field">
          <label htmlFor="gemini-key">Gemini API Key (optional)</label>
          <input
            id="gemini-key"
            className="input"
            type="password"
            placeholder="AIza..."
            value={settings.geminiApiKey}
            onChange={(e) => onUpdate({ ...settings, geminiApiKey: e.target.value })}
            autoComplete="off"
          />
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-danger btn-sm" onClick={onResetAll}>
            <RotateCcw size={14} /> Reset App Data
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
