import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Info,
  Loader2,
  Moon,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  CHRONOTYPE_OPTIONS,
  INTENSITY_OPTIONS,
  MENTAL_GOALS,
  OBSTACLE_OPTIONS,
  PHYSICAL_GOALS,
  WORK_MODE_OPTIONS,
} from '../data/options';
import type { AlarmPermissions, UserProfile } from '../types';
import { parseTimeToMinutes } from '../utils/time';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  permissions: AlarmPermissions;
  isGenerating: boolean;
  hasExistingPlan: boolean;
  autoSetAlarms: boolean;
  onToggleAutoAlarms: (val: boolean) => void;
  onRequestNotifications: () => Promise<void>;
  onUnlockSound: () => Promise<void>;
  onGenerate: (profile: UserProfile) => Promise<void>;
  onCancel?: () => void;
}

const TOTAL_STEPS = 4;

export function OnboardingWizard({
  initialProfile,
  permissions,
  isGenerating,
  hasExistingPlan,
  autoSetAlarms,
  onToggleAutoAlarms,
  onRequestNotifications,
  onUnlockSound,
  onGenerate,
  onCancel,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>(initialProfile);

  const toggleItem = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const sleepDuration = (() => {
    let wake = parseTimeToMinutes(profile.wakeTime);
    const sleep = parseTimeToMinutes(profile.sleepTime);
    if (wake <= sleep) wake += 1440;
    return Math.round(((wake - sleep) / 60) * 10) / 10;
  })();

  const handleNext = () => {
    if (step < TOTAL_STEPS) setStep(step + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const canProceed =
    step === 2 ? profile.physicalGoals.length > 0 : step === 3 ? profile.mentalGoals.length > 0 : true;

  return (
    <div className="onboarding-wrap">
      <div className="onboarding-hero">
        <div className="eyebrow">
          <Sparkles size={13} />
          AI Daily Rhythm &amp; Smart Alarms
        </div>
        <h1>Build a day your body and mind actually love.</h1>
        <p>
          Answer a few quick questions about your routine and goals. Cadence designs a balanced daily plan
          and arms smart alarms once you allow notifications on your phone.
        </p>
      </div>

      <div className="wizard-card">
        <div className="step-progress">
          <div className="step-bars" aria-hidden="true">
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <div key={idx} className={`step-bar ${idx + 1 <= step ? 'active' : ''}`} />
            ))}
          </div>
          <span className="step-label">
            Step {step} of {TOTAL_STEPS}
          </span>
        </div>

        {step === 1 && (
          <div>
            <h2 className="wizard-title">Tell us about your daily rhythm</h2>
            <p className="wizard-subtitle">We anchor every habit and alarm around your real hours.</p>

            <div className="field">
              <label htmlFor="user-name">Your first name (optional)</label>
              <input
                id="user-name"
                className="input"
                type="text"
                placeholder="e.g. Aarav, Maya, Jordan"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </div>

            <div className="field-grid">
              <div className="field">
                <label htmlFor="wake-time">Usual wake time</label>
                <input
                  id="wake-time"
                  className="input tabular"
                  type="time"
                  value={profile.wakeTime}
                  onChange={(e) => setProfile({ ...profile, wakeTime: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="sleep-time">Target bedtime</label>
                <input
                  id="sleep-time"
                  className="input tabular"
                  type="time"
                  value={profile.sleepTime}
                  onChange={(e) => setProfile({ ...profile, sleepTime: e.target.value })}
                />
              </div>
            </div>

            <div className="sleep-indicator tabular">
              <Moon size={13} />
              Estimated sleep window: {sleepDuration} hours
              {sleepDuration < 6.5 ? ' — consider an earlier bedtime' : ''}
            </div>

            <div className="field-grid">
              <div className="field">
                <label htmlFor="work-start">Work / study starts</label>
                <input
                  id="work-start"
                  className="input tabular"
                  type="time"
                  value={profile.workStart}
                  onChange={(e) => setProfile({ ...profile, workStart: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="work-end">Work / study ends</label>
                <input
                  id="work-end"
                  className="input tabular"
                  type="time"
                  value={profile.workEnd}
                  onChange={(e) => setProfile({ ...profile, workEnd: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="work-mode">Work / lifestyle setup</label>
              <select
                id="work-mode"
                className="select"
                value={profile.workMode}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    workMode: e.target.value as UserProfile['workMode'],
                    hasCommute: e.target.value === 'office' ? true : profile.hasCommute,
                  })
                }
              >
                {WORK_MODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.desc}
                  </option>
                ))}
              </select>
            </div>

            {profile.workMode !== 'remote' && (
              <div className="switch-row" style={{ marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>Include commute time</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    Adds morning &amp; evening transition blocks
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {profile.hasCommute && (
                    <input
                      className="input tabular"
                      type="number"
                      min={10}
                      max={90}
                      step={5}
                      style={{ width: 78, height: 34, padding: '0 8px', textAlign: 'center' }}
                      value={profile.commuteMinutes}
                      onChange={(e) =>
                        setProfile({ ...profile, commuteMinutes: Number(e.target.value) || 30 })
                      }
                      aria-label="Commute minutes"
                    />
                  )}
                  <button
                    type="button"
                    className={`toggle ${profile.hasCommute ? 'on' : ''}`}
                    onClick={() => setProfile({ ...profile, hasCommute: !profile.hasCommute })}
                    aria-label="Toggle commute time"
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>
              </div>
            )}

            <div className="field" style={{ marginBottom: 0 }}>
              <label>When does your energy naturally peak?</label>
              <div className="field-grid-3">
                {CHRONOTYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`choice-card ${profile.chronotype === opt.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, chronotype: opt.value })}
                  >
                    <span className="choice-title">{opt.label}</span>
                    <span className="choice-desc">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="wizard-title">What do you want to achieve physically?</h2>
            <p className="wizard-subtitle">Pick one or more goals so we schedule the right training and recovery.</p>

            <div className="choice-grid">
              {PHYSICAL_GOALS.map((goal) => {
                const selected = profile.physicalGoals.includes(goal.id);
                return (
                  <button
                    key={goal.id}
                    type="button"
                    className={`choice-card physical ${selected ? 'selected' : ''}`}
                    onClick={() =>
                      setProfile({ ...profile, physicalGoals: toggleItem(profile.physicalGoals, goal.id) })
                    }
                  >
                    <span className="choice-title">
                      {goal.label}
                      {selected && <Check size={16} color="var(--physical)" />}
                    </span>
                    <span className="choice-desc">{goal.subtitle}</span>
                  </button>
                );
              })}
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label>Current fitness baseline</label>
              <div className="field-grid-3">
                {(['beginner', 'intermediate', 'active'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`choice-card ${profile.fitnessLevel === lvl ? 'selected physical' : ''}`}
                    onClick={() => setProfile({ ...profile, fitnessLevel: lvl })}
                  >
                    <span className="choice-title" style={{ textTransform: 'capitalize' }}>
                      {lvl}
                    </span>
                    <span className="choice-desc">
                      {lvl === 'beginner'
                        ? 'Restarting gently'
                        : lvl === 'intermediate'
                          ? '2–3 days/week'
                          : '4+ days/week'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="wizard-title">What do you want to strengthen mentally?</h2>
            <p className="wizard-subtitle">Select your mental targets and any friction holding you back.</p>

            <div className="choice-grid">
              {MENTAL_GOALS.map((goal) => {
                const selected = profile.mentalGoals.includes(goal.id);
                return (
                  <button
                    key={goal.id}
                    type="button"
                    className={`choice-card mental ${selected ? 'selected' : ''}`}
                    onClick={() =>
                      setProfile({ ...profile, mentalGoals: toggleItem(profile.mentalGoals, goal.id) })
                    }
                  >
                    <span className="choice-title">
                      {goal.label}
                      {selected && <Check size={16} color="var(--mental)" />}
                    </span>
                    <span className="choice-desc">{goal.subtitle}</span>
                  </button>
                );
              })}
            </div>

            <div className="field">
              <label>Biggest daily obstacles (optional)</label>
              <div className="chip-wrap" style={{ marginBottom: 0 }}>
                {OBSTACLE_OPTIONS.map((obs) => {
                  const active = profile.obstacles.includes(obs);
                  return (
                    <button
                      key={obs}
                      type="button"
                      className={`chip ${active ? 'active' : ''}`}
                      onClick={() =>
                        setProfile({ ...profile, obstacles: toggleItem(profile.obstacles, obs) })
                      }
                    >
                      {obs}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="custom-note">Anything else we should know? (optional)</label>
              <textarea
                id="custom-note"
                className="textarea"
                placeholder="e.g. I have a knee injury, want to study Spanish for 20 min, or prefer evening walks..."
                value={profile.customNote}
                onChange={(e) => setProfile({ ...profile, customNote: e.target.value })}
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="wizard-title">Pace &amp; phone alarm permissions</h2>
            <p className="wizard-subtitle">
              Choose how intense your plan should feel, then grant notification permission so Cadence can
              automatically alert you on time.
            </p>

            <div className="field">
              <label>Routine intensity</label>
              <div className="field-grid-3">
                {INTENSITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`choice-card ${profile.intensity === opt.value ? 'selected' : ''}`}
                    onClick={() => setProfile({ ...profile, intensity: opt.value })}
                  >
                    <span className="choice-title">{opt.label}</span>
                    <span className="choice-desc">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="permission-preview-box">
              <div className="switch-row" style={{ paddingTop: 0 }}>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                    Automatically arm alarms for my routine
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                    Turns on smart reminders for each block (you can toggle any block later).
                  </div>
                </div>
                <button
                  type="button"
                  className={`toggle ${autoSetAlarms ? 'on' : ''}`}
                  onClick={() => onToggleAutoAlarms(!autoSetAlarms)}
                  aria-label="Toggle automatic alarms"
                >
                  <span className="toggle-thumb" />
                </button>
              </div>

              <div className="permission-row">
                <div className="permission-info">
                  <div className="permission-icon">
                    <Bell size={17} />
                  </div>
                  <div>
                    <div className="permission-title">Phone / Browser Notifications</div>
                    <div className="permission-desc">
                      {permissions.notifications === 'granted'
                        ? 'Permission granted — alerts are ready.'
                        : permissions.notifications === 'denied'
                          ? 'Blocked in browser settings — enable manually or use Calendar Export.'
                          : permissions.notifications === 'unsupported'
                            ? 'Not supported here — use Calendar (.ics) Export for native alerts.'
                            : 'Tap Allow so Cadence can notify you when each routine block starts.'}
                    </div>
                  </div>
                </div>
                {permissions.notifications === 'granted' ? (
                  <span className="badge badge-success">
                    <Check size={12} /> Enabled
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void onRequestNotifications()}
                    disabled={permissions.notifications === 'unsupported'}
                  >
                    Allow
                  </button>
                )}
              </div>

              <div className="permission-row" style={{ paddingBottom: 2 }}>
                <div className="permission-info">
                  <div className="permission-icon">
                    <Volume2 size={17} />
                  </div>
                  <div>
                    <div className="permission-title">Unlock Alarm Sound</div>
                    <div className="permission-desc">
                      Lets your phone play a chime when an alarm fires inside Cadence.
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
                    Enable
                  </button>
                )}
              </div>
            </div>

            <div className="note-callout">
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Web browsers cannot silently overwrite the built-in iOS or Android Clock app for security.
                After generating your plan, you get live browser alarms + one-tap{' '}
                <strong>.ics Calendar sync</strong> (native phone alerts even when closed) and Android Clock
                shortcuts.
              </span>
            </div>
          </div>
        )}

        <div className="wizard-footer">
          <div>
            {step > 1 ? (
              <button type="button" className="btn btn-soft" onClick={handleBack}>
                <ArrowLeft size={16} /> Back
              </button>
            ) : hasExistingPlan && onCancel ? (
              <button type="button" className="btn btn-soft" onClick={onCancel}>
                Cancel
              </button>
            ) : (
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Takes ~60 seconds</span>
            )}
          </div>

          {step < TOTAL_STEPS ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNext}
              disabled={!canProceed}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => void onGenerate(profile)}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <>
                  <Loader2 size={17} className="spinner" /> Crafting routine...
                </>
              ) : (
                <>
                  <Sparkles size={17} /> Generate My Routine
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
