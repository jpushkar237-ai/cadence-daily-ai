import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  Bell,
  BellOff,
  Brain,
  Briefcase,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  ExternalLink,
  Loader2,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Utensils,
  Wand2,
} from 'lucide-react';
import { CATEGORY_META, REFINEMENT_CHIPS } from '../data/options';
import type { AlarmPermissions, AppSettings, BlockCategory, RoutineBlock, RoutinePlan } from '../types';
import { exportRoutineToICS, isAndroidDevice, openAndroidClockAlarm } from '../utils/alarmEngine';
import {
  formatDisplayTime,
  formatDuration,
  formatMinutesToHHMM,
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

const CATEGORY_ICONS: Record<BlockCategory, ReactNode> = {
  physical: <Dumbbell size={12} />,
  mental: <Brain size={12} />,
  work: <Briefcase size={12} />,
  nutrition: <Utensils size={12} />,
  recovery: <Moon size={12} />,
};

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
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const android = isAndroidDevice();

  const totalCount = plan.blocks.length;
  const completedCount = plan.blocks.filter((b) => b.completed).length;
  const armedCount = plan.blocks.filter((b) => b.alarmEnabled).length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Compute pillar minutes summary
  const sumMins = (cat: BlockCategory) =>
    plan.blocks.filter((b) => b.category === cat).reduce((acc, b) => acc + b.durationMinutes, 0);
  const physicalMins = sumMins('physical');
  const mentalMins = sumMins('mental');
  const workMins = sumMins('work');

  const ringRadius = 40;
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

  // Compute horizontal Day-Arc bounds from first block to last block end
  const firstStart = plan.blocks.length > 0 ? parseTimeToMinutes(plan.blocks[0].startTime) : 360;
  const arcSpan = (() => {
    if (plan.blocks.length === 0) return 960;
    const last = plan.blocks[plan.blocks.length - 1];
    let lastEnd = parseTimeToMinutes(last.startTime) + last.durationMinutes;
    if (lastEnd <= firstStart) lastEnd += 1440;
    return Math.max(480, lastEnd - firstStart);
  })();

  const toOffsetMinutes = (hhmm: string) => {
    let m = parseTimeToMinutes(hhmm);
    if (m < firstStart - 60) m += 1440;
    return m - firstStart;
  };

  const nowOffsetPct = (() => {
    let rel = currentMins - firstStart;
    if (rel < -60) rel += 1440;
    return (rel / arcSpan) * 100;
  })();

  const handleJumpToBlock = (block: RoutineBlock) => {
    setFilter('all');
    setHighlightId(block.id);
    window.setTimeout(() => {
      document.getElementById(`block-${block.id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 40);
    window.setTimeout(() => setHighlightId((cur) => (cur === block.id ? null : cur)), 1800);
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

  const midHHMM = formatMinutesToHHMM(firstStart + arcSpan / 2);
  const endHHMM = formatMinutesToHHMM(firstStart + arcSpan);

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

          <div className="stat-strip tabular">
            <span className="stat-chip">
              <Dumbbell size={13} color="var(--physical)" />
              <strong>{formatDuration(physicalMins)}</strong> physical
            </span>
            <span className="stat-chip">
              <Brain size={13} color="var(--mental)" />
              <strong>{formatDuration(mentalMins)}</strong> mental
            </span>
            <span className="stat-chip">
              <Briefcase size={13} color="var(--work)" />
              <strong>{formatDuration(workMins)}</strong> focus
            </span>
          </div>

          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleExportICS}>
              <CalendarPlus size={15} /> Sync Phone Calendar (.ics)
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
            <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
              <defs>
                <linearGradient id="cadenceRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--physical)" />
                  <stop offset="100%" stopColor="var(--mental)" />
                </linearGradient>
              </defs>
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke="var(--bg-soft)"
                strokeWidth="8"
              />
              <circle
                cx="48"
                cy="48"
                r={ringRadius}
                fill="none"
                stroke="url(#cadenceRingGrad)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 48 48)"
                style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>
            <div className="ring-label tabular">
              <span className="ring-value">{pct}%</span>
              <span className="ring-sub">Today</span>
            </div>
          </div>
          <div style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            <strong className="tabular" style={{ color: 'var(--ink)' }}>
              {completedCount} of {totalCount}
            </strong>{' '}
            done
          </div>
        </div>
      </section>

      {/* Horizontal Day Arc Overview */}
      <section className="day-arc-card" aria-label="Visual day rhythm overview">
        <div className="day-arc-header">
          <span className="day-arc-title">
            <Clock size={13} /> Day at a glance
          </span>
          <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
            Click any block to jump below
          </span>
        </div>
        <div className="day-arc-track">
          {plan.blocks.map((block) => {
            const leftPct = Math.max(0, Math.min(99, (toOffsetMinutes(block.startTime) / arcSpan) * 100));
            const widthPct = Math.max(1.2, Math.min(100 - leftPct, (block.durationMinutes / arcSpan) * 100));
            const meta = CATEGORY_META[block.category];
            return (
              <button
                key={block.id}
                type="button"
                className={`day-arc-seg ${block.completed ? 'done' : ''}`}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  background: meta.color,
                }}
                title={`${formatDisplayTime(block.startTime, settings.clockFormat)} — ${block.title} (${formatDuration(block.durationMinutes)})`}
                aria-label={`Jump to ${block.title}`}
                onClick={() => handleJumpToBlock(block)}
              />
            );
          })}
          {nowOffsetPct >= 0 && nowOffsetPct <= 100 && (
            <div
              className="day-arc-now"
              style={{ left: `${nowOffsetPct}%` }}
              title="Current time"
            />
          )}
        </div>
        <div className="day-arc-axis tabular">
          <span>{formatDisplayTime(formatMinutesToHHMM(firstStart), settings.clockFormat)}</span>
          <span>{formatDisplayTime(midHHMM, settings.clockFormat)}</span>
          <span>{formatDisplayTime(endHHMM, settings.clockFormat)}</span>
        </div>
      </section>

      {/* Permission Banner */}
      <div className={`alarm-banner ${permissionsReady ? 'active' : ''}`}>
        <div className="alarm-banner-text">
          <div className="alarm-banner-icon">
            {permissionsReady ? (
              <ShieldCheck size={19} color="var(--success)" />
            ) : (
              <Bell size={19} color="var(--warning)" />
            )}
          </div>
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

      {/* Connected Editorial Timeline */}
      <section className="timeline" aria-label="Daily routine timeline">
        {filteredBlocks.length === 0 ? (
          <div
            style={{
              background: 'var(--surface)',
              border: '1px dashed var(--border-strong)',
              borderRadius: 18,
              padding: '36px 20px',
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
            const isHighlighted = highlightId === block.id;

            return (
              <div
                key={block.id}
                id={`block-${block.id}`}
                className={`timeline-row ${current ? 'is-current' : ''} ${block.completed ? 'is-done' : ''}`}
              >
                <div className="timeline-time-col tabular">
                  <span className="block-time-main">
                    {formatDisplayTime(block.startTime, settings.clockFormat)}
                  </span>
                  <span className="block-time-end">
                    {formatDisplayTime(endTime, settings.clockFormat)}
                  </span>
                  {current && (
                    <span className="block-now-tag">
                      <Clock size={9} /> NOW
                    </span>
                  )}
                </div>

                <div className="timeline-rail-col" aria-hidden="true">
                  <span className="timeline-rail-line" />
                  <span
                    className="timeline-node"
                    style={{
                      borderColor: meta.color,
                      background: current ? meta.color : 'var(--surface-solid)',
                    }}
                  />
                </div>

                <article
                  className={`block-card ${current ? 'current' : ''} ${block.completed ? 'completed' : ''} ${isHighlighted ? 'highlighted' : ''}`}
                >
                  <div className="block-body">
                    <div className="block-meta">
                      <span
                        className="cat-tag"
                        style={{ background: meta.bg, color: meta.color }}
                      >
                        {CATEGORY_ICONS[block.category]}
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
                      <Check size={16} strokeWidth={2.6} />
                    </button>
                  </div>
                </article>
              </div>
            );
          })
        )}
      </section>

      {/* Coaching Tips */}
      {plan.coachingTips.length > 0 && (
        <section className="tips-card">
          <h3>
            <Sparkles size={17} color="var(--mental)" /> Coach’s Notes for Consistency
          </h3>
          <div className="tips-grid">
            {plan.coachingTips.map((tip, idx) => (
              <div key={idx} className="tip-item">
                <span className="tip-num">0{idx + 1}</span>
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
