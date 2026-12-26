export type BlockCategory = 'physical' | 'mental' | 'work' | 'nutrition' | 'recovery';

export type Chronotype = 'morning' | 'balanced' | 'evening';

export type Intensity = 'gentle' | 'balanced' | 'ambitious';

export type WorkMode = 'remote' | 'office' | 'student' | 'shift' | 'flexible';

export interface UserProfile {
  name: string;
  wakeTime: string; // HH:MM
  sleepTime: string; // HH:MM
  workStart: string; // HH:MM
  workEnd: string; // HH:MM
  workMode: WorkMode;
  chronotype: Chronotype;
  hasCommute: boolean;
  commuteMinutes: number;
  physicalGoals: string[];
  mentalGoals: string[];
  focusAreas: string[];
  intensity: Intensity;
  fitnessLevel: 'beginner' | 'intermediate' | 'active';
  obstacles: string[];
  customNote: string;
}

export interface RoutineBlock {
  id: string;
  title: string;
  category: BlockCategory;
  startTime: string; // HH:MM
  durationMinutes: number;
  description: string;
  why: string;
  alarmEnabled: boolean;
  alarmLeadMinutes: number; // 0 = at start, 5 = 5 min before
  completed: boolean;
  pinned?: boolean;
}

export interface RoutinePlan {
  id: string;
  generatedAt: string;
  generatedBy: 'cadence-engine' | 'gemini-ai';
  headline: string;
  summary: string;
  coachingTips: string[];
  blocks: RoutineBlock[];
  refinementHistory: string[];
}

export interface AlarmPermissions {
  notifications: NotificationPermission | 'unsupported';
  soundUnlocked: boolean;
  wakeLockEnabled: boolean;
  vibrationEnabled: boolean;
  alarmSound: 'chime' | 'pulse' | 'sunrise';
}

export interface TriggeredAlarm {
  blockId: string;
  title: string;
  category: BlockCategory;
  startTime: string;
  description: string;
  leadMinutes: number;
  triggeredAt: number;
  isTest?: boolean;
}

export interface AppSettings {
  geminiApiKey: string;
  alarmVolume: number; // 0.1 to 1.0
  autoSetAlarmsOnGenerate: boolean;
  defaultLeadMinutes: number;
  clockFormat: '12h' | '24h';
}
