import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CheckCircle2, Clock, Moon, Settings, Sun } from 'lucide-react';
import { ActiveAlarmOverlay } from './components/ActiveAlarmOverlay';
import { AlarmPermissionPanel } from './components/AlarmPermissionPanel';
import { BlockEditorModal } from './components/BlockEditorModal';
import { OnboardingWizard } from './components/OnboardingWizard';
import { RoutineDashboard } from './components/RoutineDashboard';
import { SettingsModal } from './components/SettingsModal';
import { DEFAULT_PROFILE } from './data/options';
import type {
  AlarmPermissions,
  AppSettings,
  RoutineBlock,
  RoutinePlan,
  TriggeredAlarm,
  UserProfile,
} from './types';
import { generateRoutineWithAI } from './utils/aiPlanner';
import {
  acquireWakeLock,
  getNotificationPermissionState,
  requestNotificationPermission,
  sendBrowserNotification,
  startAlarmLoop,
  stopAlarmLoop,
  unlockAlarmAudio,
} from './utils/alarmEngine';
import {
  formatCountdown,
  formatDisplayTime,
  formatMinutesToHHMM,
  getAlarmTriggerHHMM,
  getGreeting,
  getSecondsUntilNextHHMM,
  parseTimeToMinutes,
} from './utils/time';

const STORAGE_KEYS = {
  profile: 'cadence_profile_v1',
  plan: 'cadence_plan_v1',
  settings: 'cadence_settings_v1',
  sound: 'cadence_sound_v1',
  theme: 'cadence_theme_v1',
};

const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: '',
  alarmVolume: 0.75,
  autoSetAlarmsOnGenerate: true,
  defaultLeadMinutes: 5,
  clockFormat: '12h',
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile>(() => loadJSON(STORAGE_KEYS.profile, DEFAULT_PROFILE));
  const [plan, setPlan] = useState<RoutinePlan | null>(() => loadJSON(STORAGE_KEYS.plan, null));
  const [settings, setSettings] = useState<AppSettings>(() =>
    ({ ...DEFAULT_SETTINGS, ...loadJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS) })
  );
  const [view, setView] = useState<'onboarding' | 'dashboard'>(() => (loadJSON(STORAGE_KEYS.plan, null) ? 'dashboard' : 'onboarding'));
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    loadJSON<'light' | 'dark'>(STORAGE_KEYS.theme, 'light')
  );

  const [permissions, setPermissions] = useState<AlarmPermissions>(() => ({
    notifications: getNotificationPermissionState(),
    soundUnlocked: false,
    wakeLockEnabled: false,
    vibrationEnabled: true,
    alarmSound: loadJSON<AlarmPermissions['alarmSound']>(STORAGE_KEYS.sound, 'chime'),
  }));

  const [now, setNow] = useState<Date>(() => new Date());
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);

  const [showPermissions, setShowPermissions] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editingBlock, setEditingBlock] = useState<RoutineBlock | null | 'new'>(null);

  const [activeAlarm, setActiveAlarm] = useState<TriggeredAlarm | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const firedKeysRef = useRef<Set<string>>(new Set());
  const snoozeQueueRef = useRef<Array<{ at: number; alarm: TriggeredAlarm }>>([]);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const testTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist core state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      if (plan) localStorage.setItem(STORAGE_KEYS.plan, JSON.stringify(plan));
      else localStorage.removeItem(STORAGE_KEYS.plan);
    } catch {
      // ignore
    }
  }, [plan]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#11100F' : '#F6F3ED');
    try {
      localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sound, JSON.stringify(permissions.alarmSound));
    } catch {
      // ignore
    }
  }, [permissions.alarmSound]);

  // Sync notification state when tab regains focus
  useEffect(() => {
    const onVisibility = () => {
      setPermissions((p) => ({ ...p, notifications: getNotificationPermissionState() }));
      if (document.visibilityState === 'visible' && permissions.wakeLockEnabled && !wakeLockRef.current) {
        void acquireWakeLock().then((wl) => {
          wakeLockRef.current = wl;
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [permissions.wakeLockEnabled]);

  const fireAlarm = useCallback(
    (alarm: TriggeredAlarm) => {
      setActiveAlarm(alarm);
      startAlarmLoop(permissions.alarmSound, settings.alarmVolume, permissions.vibrationEnabled);
      void sendBrowserNotification(
        alarm.isTest ? 'Cadence Test Alarm' : `Cadence: ${alarm.title}`,
        alarm.leadMinutes > 0
          ? `Starts in ${alarm.leadMinutes} min (${formatDisplayTime(alarm.startTime, settings.clockFormat)}) — ${alarm.description}`
          : alarm.description,
        alarm.blockId
      );
    },
    [permissions.alarmSound, permissions.vibrationEnabled, settings.alarmVolume, settings.clockFormat]
  );

  // Live 1-second clock & alarm scheduler
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      const dateStamp = `${current.getFullYear()}-${current.getMonth() + 1}-${current.getDate()}`;
      const currentHHMM = formatMinutesToHHMM(current.getHours() * 60 + current.getMinutes());

      // Check snoozed alarms
      if (snoozeQueueRef.current.length > 0 && !activeAlarm) {
        const dueIdx = snoozeQueueRef.current.findIndex((s) => current.getTime() >= s.at);
        if (dueIdx !== -1) {
          const [due] = snoozeQueueRef.current.splice(dueIdx, 1);
          fireAlarm({ ...due.alarm, triggeredAt: current.getTime() });
          return;
        }
      }

      // Check scheduled routine alarms
      if (!plan || activeAlarm || current.getSeconds() > 2) return;
      for (const block of plan.blocks) {
        if (!block.alarmEnabled || block.completed) continue;
        const triggerHHMM = getAlarmTriggerHHMM(block.startTime, block.alarmLeadMinutes);
        const key = `${dateStamp}:${block.id}:${triggerHHMM}`;
        if (triggerHHMM === currentHHMM && !firedKeysRef.current.has(key)) {
          firedKeysRef.current.add(key);
          fireAlarm({
            blockId: block.id,
            title: block.title,
            category: block.category,
            startTime: block.startTime,
            description: block.description,
            leadMinutes: block.alarmLeadMinutes,
            triggeredAt: current.getTime(),
          });
          break;
        }
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [plan, activeAlarm, fireAlarm]);

  // Compute next upcoming alarm
  const nextAlarm = useMemo(() => {
    if (!plan) return null;
    const candidates = plan.blocks
      .filter((b) => b.alarmEnabled && !b.completed)
      .map((b) => {
        const triggerHHMM = getAlarmTriggerHHMM(b.startTime, b.alarmLeadMinutes);
        return {
          block: b,
          triggerHHMM,
          secondsAway: getSecondsUntilNextHHMM(triggerHHMM, now),
        };
      })
      .sort((a, b) => a.secondsAway - b.secondsAway);
    return candidates[0] ?? null;
  }, [plan, now]);

  const handleRequestNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermissions((p) => ({ ...p, notifications: result }));
    if (result === 'granted') {
      showToast('Phone notifications enabled!');
    } else if (result === 'denied') {
      showToast('Notifications blocked — allow them in browser site settings or export .ics');
    }
  };

  const handleUnlockSound = async () => {
    const ok = await unlockAlarmAudio();
    setPermissions((p) => ({ ...p, soundUnlocked: ok }));
    showToast(ok ? 'Alarm audio unlocked and ready' : 'Audio unlock failed — tap screen and retry');
  };

  const handleToggleWakeLock = async () => {
    if (permissions.wakeLockEnabled) {
      await wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
      setPermissions((p) => ({ ...p, wakeLockEnabled: false }));
      showToast('Screen Wake Lock turned off');
    } else {
      const wl = await acquireWakeLock();
      if (wl) {
        wakeLockRef.current = wl;
        wl.addEventListener('release', () => {
          wakeLockRef.current = null;
        });
        setPermissions((p) => ({ ...p, wakeLockEnabled: true }));
        showToast('Screen will stay awake for live alarms');
      } else {
        showToast('Could not activate Wake Lock on this device');
      }
    }
  };

  const handleTriggerTestAlarm = () => {
    void unlockAlarmAudio().then((ok) => {
      if (ok) setPermissions((p) => ({ ...p, soundUnlocked: true }));
    });
    if (testTimerRef.current) window.clearTimeout(testTimerRef.current);
    showToast('Test alarm scheduled in 5 seconds...');
    testTimerRef.current = window.setTimeout(() => {
      const d = new Date();
      fireAlarm({
        blockId: 'test-alarm',
        title: 'Time to hydrate & begin your flow',
        category: 'physical',
        startTime: formatMinutesToHHMM(d.getHours() * 60 + d.getMinutes()),
        description: 'Your Cadence alarm tone, vibration, and notification alert are working.',
        leadMinutes: 0,
        triggeredAt: d.getTime(),
        isTest: true,
      });
    }, 5000);
  };

  const handleGenerate = async (nextProfile: UserProfile) => {
    setProfile(nextProfile);
    setIsGenerating(true);
    try {
      const generated = await generateRoutineWithAI(nextProfile, {
        geminiApiKey: settings.geminiApiKey,
        autoAlarms: settings.autoSetAlarmsOnGenerate,
        defaultLeadMinutes: settings.defaultLeadMinutes,
      });
      setPlan(generated);
      setView('dashboard');
      firedKeysRef.current.clear();
      const armed = generated.blocks.filter((b) => b.alarmEnabled).length;
      showToast(
        settings.autoSetAlarmsOnGenerate
          ? `Routine ready — ${armed} smart alarms armed`
          : 'Your daily routine is ready!'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefine = async (instruction: string) => {
    if (!plan) return;
    setIsRefining(true);
    try {
      const updated = await generateRoutineWithAI(profile, {
        geminiApiKey: settings.geminiApiKey,
        autoAlarms: settings.autoSetAlarmsOnGenerate,
        defaultLeadMinutes: settings.defaultLeadMinutes,
        refinement: instruction,
        previousHistory: plan.refinementHistory,
      });
      setPlan(updated);
      firedKeysRef.current.clear();
      showToast(`Adapted routine: "${instruction}"`);
    } finally {
      setIsRefining(false);
    }
  };

  const handleToggleComplete = (id: string) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        blocks: prev.blocks.map((b) => (b.id === id ? { ...b, completed: !b.completed } : b)),
      };
    });
  };

  const handleToggleAlarm = (id: string) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        blocks: prev.blocks.map((b) => (b.id === id ? { ...b, alarmEnabled: !b.alarmEnabled } : b)),
      };
    });
  };

  const handleArmAllAlarms = (armed: boolean) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        blocks: prev.blocks.map((b) => ({ ...b, alarmEnabled: armed })),
      };
    });
    showToast(armed ? 'All routine alarms armed' : 'All routine alarms muted');
  };

  const handleSaveBlock = (saved: RoutineBlock) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const exists = prev.blocks.some((b) => b.id === saved.id);
      const nextBlocks = exists
        ? prev.blocks.map((b) => (b.id === saved.id ? saved : b))
        : [...prev.blocks, saved];

      const wake = parseTimeToMinutes(profile.wakeTime);
      nextBlocks.sort(
        (a, b) =>
          ((parseTimeToMinutes(a.startTime) - wake + 1440) % 1440) -
          ((parseTimeToMinutes(b.startTime) - wake + 1440) % 1440)
      );
      return { ...prev, blocks: nextBlocks };
    });
    setEditingBlock(null);
    showToast('Routine updated');
  };

  const handleDeleteBlock = (id: string) => {
    setPlan((prev) => {
      if (!prev) return prev;
      return { ...prev, blocks: prev.blocks.filter((b) => b.id !== id) };
    });
    setEditingBlock(null);
    showToast('Block removed');
  };

  const handleResetAll = () => {
    stopAlarmLoop();
    setPlan(null);
    setProfile(DEFAULT_PROFILE);
    setSettings(DEFAULT_SETTINGS);
    setShowSettings(false);
    setView('onboarding');
    localStorage.clear();
    showToast('All data cleared');
  };

  const currentHHMM = formatMinutesToHHMM(now.getHours() * 60 + now.getMinutes());
  const permissionsReady = permissions.notifications === 'granted' && permissions.soundUnlocked;

  return (
    <div className="app-shell">
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>

      <header className="topbar">
        <div className="container topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => (plan ? setView('dashboard') : setView('onboarding'))}
          >
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="9" stroke="#F7F5F0" strokeWidth="2.2" opacity="0.28" />
                <path
                  d="M12 3a9 9 0 1 1-7.8 13.5"
                  stroke="#E07549"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path d="M12 12V7.2M12 12l3.4 2" stroke="#F7F5F0" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
            <span className="brand-name">Cadence</span>
          </button>

          <div className="topbar-center">
            <div className="live-clock-pill tabular">
              <span className="live-pulse" aria-hidden="true" />
              <Clock size={13} color="var(--ink-muted)" />
              <span>{getGreeting(now)}</span>
              <span style={{ color: 'var(--ink-muted)' }}>·</span>
              <span>{formatDisplayTime(currentHHMM, settings.clockFormat)}</span>
            </div>

            {plan && nextAlarm && (
              <div className="next-alarm-pill tabular">
                <Bell size={13} />
                <span>
                  Next in {formatCountdown(nextAlarm.secondsAway)}
                </span>
              </div>
            )}
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Dusk dark mode' : 'Daylight mode'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowPermissions(true)}
              aria-label="Phone & alarm permissions"
              title="Phone & alarm permissions"
            >
              <Bell size={17} />
              <span
                className="dot-badge"
                style={{ background: permissionsReady ? 'var(--success)' : 'var(--warning)' }}
              />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowSettings(true)}
              aria-label="Settings"
              title="Settings"
            >
              <Settings size={17} />
            </button>
          </div>
        </div>
      </header>

      {view === 'onboarding' || !plan ? (
        <OnboardingWizard
          initialProfile={profile}
          permissions={permissions}
          isGenerating={isGenerating}
          hasExistingPlan={Boolean(plan)}
          autoSetAlarms={settings.autoSetAlarmsOnGenerate}
          onToggleAutoAlarms={(val) =>
            setSettings((s) => ({ ...s, autoSetAlarmsOnGenerate: val }))
          }
          onRequestNotifications={handleRequestNotifications}
          onUnlockSound={handleUnlockSound}
          onGenerate={handleGenerate}
          onCancel={plan ? () => setView('dashboard') : undefined}
        />
      ) : (
        <RoutineDashboard
          plan={plan}
          permissions={permissions}
          settings={settings}
          now={now}
          isRefining={isRefining}
          onRefine={handleRefine}
          onToggleComplete={handleToggleComplete}
          onToggleAlarm={handleToggleAlarm}
          onArmAllAlarms={handleArmAllAlarms}
          onEditBlock={(block) => setEditingBlock(block)}
          onAddBlock={() => setEditingBlock('new')}
          onOpenPermissions={() => setShowPermissions(true)}
          onRetakeQuiz={() => setView('onboarding')}
          onToast={showToast}
        />
      )}

      {showPermissions && (
        <AlarmPermissionPanel
          blocks={plan?.blocks ?? []}
          planTitle={plan?.headline ?? 'Cadence Daily Routine'}
          permissions={permissions}
          settings={settings}
          onClose={() => setShowPermissions(false)}
          onRequestNotifications={handleRequestNotifications}
          onUnlockSound={handleUnlockSound}
          onToggleWakeLock={handleToggleWakeLock}
          onToggleVibration={() =>
            setPermissions((p) => ({ ...p, vibrationEnabled: !p.vibrationEnabled }))
          }
          onChangeSound={(alarmSound) => setPermissions((p) => ({ ...p, alarmSound }))}
          onChangeVolume={(alarmVolume) => setSettings((s) => ({ ...s, alarmVolume }))}
          onTriggerTestAlarm={handleTriggerTestAlarm}
          onToast={showToast}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={setSettings}
          onResetAll={handleResetAll}
          onClose={() => setShowSettings(false)}
        />
      )}

      {editingBlock !== null && (
        <BlockEditorModal
          block={editingBlock === 'new' ? null : editingBlock}
          defaultLeadMinutes={settings.defaultLeadMinutes}
          onSave={handleSaveBlock}
          onDelete={handleDeleteBlock}
          onClose={() => setEditingBlock(null)}
        />
      )}

      {activeAlarm && (
        <ActiveAlarmOverlay
          alarm={activeAlarm}
          clockFormat={settings.clockFormat}
          onStartDone={() => {
            stopAlarmLoop();
            if (!activeAlarm.isTest) {
              setPlan((prev) =>
                prev
                  ? {
                      ...prev,
                      blocks: prev.blocks.map((b) =>
                        b.id === activeAlarm.blockId ? { ...b, completed: true } : b
                      ),
                    }
                  : prev
              );
            }
            setActiveAlarm(null);
          }}
          onSnooze={(minutes) => {
            stopAlarmLoop();
            snoozeQueueRef.current.push({
              at: Date.now() + minutes * 60000,
              alarm: activeAlarm,
            });
            showToast(`Snoozed "${activeAlarm.title}" for ${minutes} min`);
            setActiveAlarm(null);
          }}
          onDismiss={() => {
            stopAlarmLoop();
            setActiveAlarm(null);
          }}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={15} color="#7fe0b2" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
