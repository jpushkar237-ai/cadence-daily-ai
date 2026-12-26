import { useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { CATEGORY_META, REFINEMENT_CHIPS } from '../data/options';
import type { AlarmPermissions, AppSettings, BlockCategory, RoutineBlock, RoutinePlan } from '../types';
import { exportRoutineToICS, isAndroidDevice, openAndroidClockAlarm } from '../utils/alarmEngine';
import {
  formatDisplayTime,
  formatDuration,
  getAlarmTriggerHHMM,
  getCurrentMinutesWithSeconds,
  getEndTime,
  parseTimeToMinutes,
} from '../utils/time';

interface RoutineDashboardProps {
  plan: RoutinePlan;
  permissions: AlarmPermissions;
  settings: AppSettings;
  now: Date;
  isRefining: boolean;
  onRefine: (instruction: string) => Promise<void>;
  onToggleComplete: (id: string) => void;
  onToggleAlarm: (id: string) => void;
  onArmAllAlarms: (armed: boolean) => void;
  onEditBlock: (block: RoutineBlock) => void;
  onAddBlock: () => void;
  onOpenPermissions: () => void;
  onRetakeQuiz: () => void;
  onToast: (msg: string) => void;
}

const FILTER_OPTIONS: Array<{ id: 'all' | BlockCategory; label: string }> = [
  { id: 'all', label: 'All blocks' },
  { id: 'physical', label: 'Physical' },
  { id: 'mental', label: 'Mental' },
  { id: 'work', label: 'Deep Work' },
  { id: 'nutrition', label: 'Fuel' },
  { id: 'recovery', label: 'Recovery' },
];

export function RoutineDashboard({
  plan,
  permissions,
  settings,
  now,
  isRefining,
  onRefine,
  onToggleComplete,
  onToggleAlarm,
  onArmAllAlarms,
  onEditBlock,
  onAddBlock,
  onOpenPermissions,
  onRetakeQuiz,
  onToast,
}: RoutineDashboardProps) {
  const [filter, setFilter] = useState<'all' | BlockCategory>('all');
  const [refineText, setRefineText] = useState('');
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({});
  const android = isAndroidDevice();

  const totalCount = plan.blocks.length;
  const completedCount = plan.blocks.filter((b) => b.completed).length;
  const armedCount = plan.blocks.filter((b) => b.alarmEnabled).length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const ringRadius = 35;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const permissionsReady = permissions.notifications === 'granted' && permissions.soundUnlocked;

  const filteredBlocks =
    filter === 'all' ? plan.blocks : plan.blocks.filter((b) => b.category === filter);

  const currentMins = getCurrentMinutesWithSeconds(now);
  const isBlockCurrent = (block: RoutineBlock) => {
    const start = parseTimeToMinutes(block.startTime);
    const end = start + block.durationMinutes;
    if (end > 1440) {
      return currentMins >= start || currentMins < end - 1440;
    }
    return currentMins >= start && currentMins < end;
  };

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = refineText.trim();
    if (!prompt || isRefining) return;
    setRefineText('');
    await onRefine(prompt);
  };

  const handleExportICS = () => {
    if (armedCount === 0) {
      onToast('Arm at least one alarm before exporting');
      return;
    }
    exportRoutineToICS(plan.blocks, plan.headline);
    onToast(`Exported ${armedCount} repeating daily alarms (.ics)`);
  };

  return (
    <main className="dashboard container">
      {/* Hero Summary */}
      <section className="hero-card">
        <div>
          <div className="hero-badges">
            <span className="badge badge-ink">
              <Sparkles size={11} />
              {plan.generatedBy === 'gemini-ai' ? 'Gemini AI Plan' : 'Cadence AI Engine'}
            </span>
            <span className="badge badge-muted tabular">
              <Bell size={11} /> {armedCount}/{totalCount} alarms armed
            </span>
            {permissionsReady ? (
              <span className="badge badge-success">
                <ShieldCheck size={11} /> Phone alerts ready
              </span>
            ) : (
              <span className="badge badge-warning">Action needed for alarms</span>
            )}
          </div>

          <h1 className="hero-title">{plan.headline}</h1>
          <p className="hero-summary">{plan.summary}</p>

          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleExportICS}>
              <CalendarPlus size={15} /> Sync to Phone Calendar (.ics)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onArmAllAlarms(armedCount < totalCount)}
            >
              {armedCount < totalCount ? (
                <>
                  <Bell size={14} /> Arm All Alarms
                </>
              ) : (
                <>
                  <BellOff size={14} /> Mute All
                </>
              )}
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={onRetakeQuiz}>
              <RefreshCw size={14} /> Update Goals
            </button>
          </div>
        </div>

        <div className="progress-ring-box">
          <div className="ring-wrap">
            <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke="var(--bg-soft)"
                strokeWidth="7"
              />
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 42 42)"
                style={{ transition: 'stroke-dashoffset 0.35s ease' }}
              />
            </svg>
            <div className="ring-label tabular">
              <span className="ring-value">{pct}%</span>
              <span className="ring-sub">Today</span>
            </div>
          </div>
          <div style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
            <strong className="tabular" style={{ color: 'var(--ink)' }}>
              {completedCount} of {totalCount}
            </strong>{' '}
            done
          </div>
        </div>
      </section>

      {/* Permission Banner */}
      <div className={`alarm-banner ${permissionsReady ? 'active' : ''}`}>
        <div className="alarm-banner-text">
          {permissionsReady ? (
            <ShieldCheck size={20} color="var(--success)" style={{ flexShrink: 0 }} />
          ) : (
            <Bell size={20} color="var(--warning)" style={{ flexShrink: 0 }} />
          )}
          <div>
            <strong>
              {permissionsReady
                ? 'Smart alarms are active & listening'
                : 'Enable phone permissions to let alarms ring automatically'}
            </strong>
            <span style={{ color: 'var(--ink-secondary)' }}>
              {permissionsReady
                ? 'Keep this tab open or installed on your Home Screen, and keep .ics Calendar synced for locked-screen reliability.'
                : 'Grant notifications and unlock alarm audio once — takes two taps.'}
            </span>
          </div>
        </div>
        <button
          type="button"
          className={`btn btn-sm ${permissionsReady ? 'btn-secondary' : 'btn-primary'}`}
          onClick={onOpenPermissions}
        >
          {permissionsReady ? 'Manage Alarms' : 'Grant Permission'}
        </button>
      </div>

      {/* AI Refinement Bar */}
      <section className="refine-card">
        <form className="refine-form" onSubmit={(e) => void handleRefineSubmit(e)}>
          <div className="refine-input-wrap">
            <Wand2 size={16} />
            <input
              type="text"
              className="refine-input"
              placeholder='Ask AI to adapt your day (e.g. "Move workout to evening", "Add more rest")...'
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isRefining || !refineText.trim()}
          >
            {isRefining ? (
              <>
                <Loader2 size={15} className="spinner" /> Updating...
              </>
            ) : (
              'Adapt Routine'
            )}
          </button>
        </form>
        <div className="refine-chips">
          {REFINEMENT_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              className="refine-chip"
              disabled={isRefining}
              onClick={() => void onRefine(chip)}
            >
              {chip}
            </button>
          ))}
        </div>
      </section>

      {/* Filter & Add Toolbar */}
      <div className="timeline-header">
        <div className="filter-pills">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`filter-pill ${filter === opt.id ? 'active' : ''}`}
              onClick={() => setFilter(opt.id)}
            >
              {opt.id !== 'all' && (
                <span
                  className="pill-dot"
                  style={{ background: CATEGORY_META[opt.id].color }}
                />
              )}
              {opt.label}
            </button>
          ))}
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={onAddBlock}>
          <Plus size={15} /> Add Block
        </button>
      </div>

      {/* Routine Timeline */}
      <section className="timeline" aria-label="Daily routine timeline">
        {filteredBlocks.length === 0 ? (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px dashed var(--border-strong)',
              borderRadius: 16,
              padding: '32px 20px',
              textAlign: 'center',
              color: 'var(--ink-secondary)',
            }}
          >
            No blocks in this category yet. Try another filter or add a custom block.
          </div>
        ) : (
          filteredBlocks.map((block) => {
            const meta = CATEGORY_META[block.category];
            const current = isBlockCurrent(block);
            const endTime = getEndTime(block.startTime, block.durationMinutes);
            const triggerTime = getAlarmTriggerHHMM(block.startTime, block.alarmLeadMinutes);
            const showWhy = !!expandedWhy[block.id];

            return (
              <article
                key={block.id}
                className={`block-card ${current ? 'current' : ''} ${block.completed ? 'completed' : ''}`}
                style={{ borderLeftColor: meta.color }}
              >
                <div className="block-time tabular">
                  <span className="block-time-main">
                    {formatDisplayTime(block.startTime, settings.clockFormat)}
                  </span>
                  <span className="block-time-end">
                    to {formatDisplayTime(endTime, settings.clockFormat)}
                  </span>
                  {current && (
                    <span className="block-now-tag">
                      <Clock size={9} /> NOW
                    </span>
                  )}
                </div>

                <div className="block-body">
                  <div className="block-meta">
                    <span
                      className="cat-tag"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <span className="block-duration tabular">
                      {formatDuration(block.durationMinutes)}
                    </span>
                    {block.alarmEnabled && block.alarmLeadMinutes > 0 && (
                      <span className="block-duration tabular">
                        · rings {formatDisplayTime(triggerTime, settings.clockFormat)}
                      </span>
                    )}
                  </div>

                  <h3 className="block-title">{block.title}</h3>
                  <p className="block-desc">{block.description}</p>

                  {block.why && (
                    <>
                      <button
                        type="button"
                        className="block-why-btn"
                        onClick={() =>
                          setExpandedWhy((prev) => ({ ...prev, [block.id]: !prev[block.id] }))
                        }
                      >
                        {showWhy ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        {showWhy ? 'Hide rationale' : 'Why this block?'}
                      </button>
                      {showWhy && <div className="block-why">{block.why}</div>}
                    </>
                  )}
                </div>

                <div className="block-controls">
                  <button
                    type="button"
                    className={`alarm-toggle ${block.alarmEnabled ? 'on' : ''}`}
                    onClick={() => onToggleAlarm(block.id)}
                    title={block.alarmEnabled ? 'Mute this alarm' : 'Arm alarm for this block'}
                  >
                    {block.alarmEnabled ? <Bell size={13} /> : <BellOff size={13} />}
                    <span className="hide-mobile">{block.alarmEnabled ? 'On' : 'Off'}</span>
                  </button>

                  {android && block.alarmEnabled && (
                    <button
                      type="button"
                      className="mini-icon-btn"
                      onClick={() => {
                        const ok = openAndroidClockAlarm(block);
                        if (ok) onToast(`Opening Android Clock for ${block.title}`);
                      }}
                      title="Send to Android Clock app"
                      aria-label="Send to Android Clock app"
                    >
                      <ExternalLink size={14} />
                    </button>
                  )}

                  <button
                    type="button"
                    className="mini-icon-btn"
                    onClick={() => onEditBlock(block)}
                    title="Edit block"
                    aria-label="Edit block"
                  >
                    <Pencil size={14} />
                  </button>

                  <button
                    type="button"
                    className={`check-btn ${block.completed ? 'done' : ''}`}
                    onClick={() => onToggleComplete(block.id)}
                    title={block.completed ? 'Mark incomplete' : 'Mark complete'}
                    aria-label={block.completed ? 'Mark incomplete' : 'Mark complete'}
                  >
                    <Check size={16} strokeWidth={2.5} />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Coaching Tips */}
      {plan.coachingTips.length > 0 && (
        <section className="tips-card">
          <h3>
            <Sparkles size={16} color="var(--mental)" /> Coach’s Notes for Consistency
          </h3>
          <div className="tips-grid">
            {plan.coachingTips.map((tip, idx) => (
              <div key={idx} className="tip-item">
                {tip}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
