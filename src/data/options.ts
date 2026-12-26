import type { BlockCategory, UserProfile } from '../types';

export interface CategoryMeta {
  label: string;
  color: string;
  bg: string;
  border: string;
}

export const CATEGORY_META: Record<BlockCategory, CategoryMeta> = {
  physical: {
    label: 'Physical',
    color: 'var(--physical)',
    bg: 'var(--physical-bg)',
    border: 'rgba(212, 93, 49, 0.25)',
  },
  mental: {
    label: 'Mental',
    color: 'var(--mental)',
    bg: 'var(--mental-bg)',
    border: 'rgba(21, 112, 123, 0.25)',
  },
  work: {
    label: 'Deep Work',
    color: 'var(--work)',
    bg: 'var(--work-bg)',
    border: 'rgba(51, 85, 145, 0.25)',
  },
  nutrition: {
    label: 'Fuel & Basics',
    color: 'var(--nutrition)',
    bg: 'var(--nutrition-bg)',
    border: 'rgba(176, 115, 20, 0.25)',
  },
  recovery: {
    label: 'Recovery',
    color: 'var(--recovery)',
    bg: 'var(--recovery-bg)',
    border: 'rgba(104, 80, 155, 0.25)',
  },
};

export interface GoalOption {
  id: string;
  label: string;
  subtitle: string;
}

export const PHYSICAL_GOALS: GoalOption[] = [
  { id: 'strength', label: 'Build strength', subtitle: 'Resistance, bodyweight, or gym progression' },
  { id: 'fat-loss', label: 'Lean & stamina', subtitle: 'Cardio, brisk walking, and consistent movement' },
  { id: 'mobility', label: 'Flexibility & posture', subtitle: 'Stretching, spine mobility, desk resets' },
  { id: 'energy', label: 'Steady daily energy', subtitle: 'Sunlight, hydration, and slump prevention' },
  { id: 'sleep', label: 'Deeper sleep', subtitle: 'Evening wind-down and circadian anchoring' },
  { id: 'running', label: 'Running / endurance', subtitle: 'Zone 2 jogs and cardiovascular base' },
];

export const MENTAL_GOALS: GoalOption[] = [
  { id: 'focus', label: 'Laser focus', subtitle: 'Distraction-free deep work sprints' },
  { id: 'calm', label: 'Less stress & anxiety', subtitle: 'Breathwork, meditation, and nervous-system resets' },
  { id: 'learning', label: 'Learn a skill daily', subtitle: 'Dedicated study, practice, or reading block' },
  { id: 'clarity', label: 'Mental clarity', subtitle: 'Morning journaling and daily prioritization' },
  { id: 'discipline', label: 'Consistency & willpower', subtitle: 'Frictionless habit anchors & alarms' },
  { id: 'detox', label: 'Digital balance', subtitle: 'Phone-free mornings and screen-off bedtime' },
];

export const OBSTACLE_OPTIONS: string[] = [
  'Snoozing alarms in the morning',
  'Afternoon energy crash',
  'Too much scrolling on phone',
  'Inconsistent work schedule',
  'Low motivation after work',
  'Trouble falling asleep on time',
];

export const WORK_MODE_OPTIONS = [
  { value: 'remote', label: 'Work from home', desc: 'Flexible environment, easy midday reset' },
  { value: 'office', label: 'In-office / hybrid', desc: 'Includes commute & office-friendly breaks' },
  { value: 'student', label: 'Student / study', desc: 'Classes, revision, and active recall blocks' },
  { value: 'shift', label: 'Busy / shift work', desc: 'Anchored strictly around work hours' },
  { value: 'flexible', label: 'Creator / flexible', desc: 'Self-directed schedule built around energy' },
] as const;

export const CHRONOTYPE_OPTIONS = [
  { value: 'morning', label: 'Early riser', desc: 'Sharpest before noon, fades after 9 PM' },
  { value: 'balanced', label: 'Steady rhythm', desc: 'Balanced energy from mid-morning to early evening' },
  { value: 'evening', label: 'Night owl', desc: 'Slow mornings, creative peak later in the day' },
] as const;

export const INTENSITY_OPTIONS = [
  { value: 'gentle', label: 'Gentle & sustainable', desc: 'Low friction, shorter blocks, extra buffer' },
  { value: 'balanced', label: 'Balanced momentum', desc: 'Structured anchors with breathing room' },
  { value: 'ambitious', label: 'High performance', desc: 'Maximized training, focus, and tight blocks' },
] as const;

export const DEFAULT_PROFILE: UserProfile = {
  name: '',
  wakeTime: '06:30',
  sleepTime: '22:45',
  workStart: '09:30',
  workEnd: '17:30',
  workMode: 'remote',
  chronotype: 'morning',
  hasCommute: false,
  commuteMinutes: 30,
  physicalGoals: ['strength', 'energy'],
  mentalGoals: ['focus', 'calm'],
  focusAreas: [],
  intensity: 'balanced',
  fitnessLevel: 'intermediate',
  obstacles: ['Too much scrolling on phone'],
  customNote: '',
};

export const REFINEMENT_CHIPS = [
  'Move workout earlier',
  'Move workout to evening',
  'Add more rest & breathing',
  'Shorter, bite-size blocks',
  'Stronger morning deep focus',
  'Stricter phone-free night',
];
