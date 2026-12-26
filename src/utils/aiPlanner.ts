import type { BlockCategory, RoutineBlock, RoutinePlan, UserProfile } from '../types';
import { formatMinutesToHHMM, parseTimeToMinutes } from './time';

function uid(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function roundTo5(minutes: number): number {
  return Math.round(minutes / 5) * 5;
}

function scaleDuration(base: number, intensity: UserProfile['intensity']): number {
  if (intensity === 'gentle') return Math.max(10, Math.round((base * 0.78) / 5) * 5);
  if (intensity === 'ambitious') return Math.max(10, Math.round((base * 1.18) / 5) * 5);
  return base;
}

function pickWorkoutCopy(profile: UserProfile): { title: string; description: string; why: string } {
  const goals = profile.physicalGoals;
  const level = profile.fitnessLevel;
  const intensityTag =
    level === 'beginner' ? 'controlled form & steady pace' : level === 'active' ? 'progressive overload' : 'solid tempo';

  if (goals.includes('strength')) {
    return {
      title: level === 'beginner' ? 'Foundational Strength Circuit' : 'Strength Training Session',
      description: `Compound push, pull, hinge, and core movements (${intensityTag}). Finish with 5 min shoulder & hip decompression.`,
      why: 'Matches your strength goal and elevates mood-regulating neurotransmitters for the hours ahead.',
    };
  }
  if (goals.includes('running')) {
    return {
      title: 'Zone 2 Run & Stride Drills',
      description: `Warm up briskly for 5 min, hold a conversational aerobic pace, and finish with light calf & hamstring mobility.`,
      why: 'Builds aerobic base and mental resilience without burning out your nervous system.',
    };
  }
  if (goals.includes('fat-loss')) {
    return {
      title: 'Metabolic Conditioning & Walk',
      description: `Alternating bodyweight intervals with a brisk incline or outdoor walk (${intensityTag}) to maximize sustainable burn.`,
      why: 'Supports lean body composition while keeping energy stable across your workday.',
    };
  }
  if (goals.includes('mobility')) {
    return {
      title: 'Full-Body Mobility & Core Flow',
      description: `Thoracic rotations, hip openers, deep squats, and slow core activation to undo hours of sitting.`,
      why: 'Directly relieves stiffness, boosts posture, and calms the nervous system.',
    };
  }
  return {
    title: 'Energizing Movement & Sunlight Walk',
    description: `Brisk outdoor movement, light dynamic stretching, and nasal breathing to prime your circadian clock.`,
    why: 'Morning daylight plus moderate movement sharpens alertness and anchors tonight’s sleep drive.',
  };
}

function pickMentalBlockCopy(profile: UserProfile): { title: string; description: string; why: string } {
  const goals = profile.mentalGoals;
  if (goals.includes('learning')) {
    return {
      title: 'Focused Skill & Reading Block',
      description: `Active study, deliberate practice, or non-fiction reading with notes—phone in another room.`,
      why: 'Consistent daily learning compounds far faster than occasional weekend marathons.',
    };
  }
  if (goals.includes('calm')) {
    return {
      title: 'Breathwork & Nervous System Reset',
      description: `5 min physiological sighs or box breathing, followed by quiet mindfulness to clear cognitive residue.`,
      why: 'Lowers baseline cortisol and helps you respond calmly instead of reacting to pings.',
    };
  }
  if (goals.includes('clarity')) {
    return {
      title: 'Mind-Clear Journaling & Review',
      description: `Capture open loops, pick tomorrow’s single highest-leverage priority, and write 2 gratitude lines.`,
      why: 'Externalizing thoughts stops mental looping and boosts follow-through.',
    };
  }
  return {
    title: 'Mindfulness & Digital Reset',
    description: `Step away from every screen. Light breathing, horizon gazing, and a quick check-in on your mood and focus.`,
    why: 'Protects attention span and rebuilds mental clarity mid-day.',
  };
}

export function buildCadenceRoutine(
  profile: UserProfile,
  options?: {
    autoAlarms?: boolean;
    defaultLeadMinutes?: number;
    refinement?: string;
    previousHistory?: string[];
  }
): RoutinePlan {
  const autoAlarms = options?.autoAlarms ?? true;
  const lead = options?.defaultLeadMinutes ?? 5;
  const refinement = (options?.refinement ?? '').trim().toLowerCase();

  let wake = parseTimeToMinutes(profile.wakeTime);
  let sleep = parseTimeToMinutes(profile.sleepTime);
  if (sleep <= wake) sleep += 1440; // overnight handling

  let workStart = parseTimeToMinutes(profile.workStart);
  let workEnd = parseTimeToMinutes(profile.workEnd);
  if (workStart < wake - 120) workStart += 1440;
  if (workEnd <= workStart) workEnd += 1440;

  const commute = profile.hasCommute && profile.workMode !== 'remote' ? clamp(profile.commuteMinutes, 10, 90) : 0;

  // Determine workout slot preference
  let workoutPreference: 'morning' | 'evening' =
    profile.chronotype === 'evening' ? 'evening' : 'morning';
  if (refinement.includes('earlier') || refinement.includes('morning workout')) {
    workoutPreference = 'morning';
  } else if (refinement.includes('evening') || refinement.includes('after work')) {
    workoutPreference = 'evening';
  } else if (workStart - commute - wake < 75) {
    workoutPreference = 'evening';
  }

  const shorterBlocks = refinement.includes('shorter') || refinement.includes('bite');
  const moreRest = refinement.includes('rest') || refinement.includes('breath') || refinement.includes('calm');
  const strongMorningFocus = refinement.includes('focus') || profile.mentalGoals.includes('focus');
  const strictPhoneOff = refinement.includes('phone') || profile.mentalGoals.includes('detox');

  const rawBlocks: Omit<RoutineBlock, 'id' | 'completed'>[] = [];
  const push = (
    title: string,
    category: BlockCategory,
    startMin: number,
    duration: number,
    description: string,
    why: string,
    alarmEnabled = autoAlarms,
    customLead?: number
  ) => {
    const dur = shorterBlocks ? Math.max(10, Math.round((duration * 0.72) / 5) * 5) : duration;
    rawBlocks.push({
      title,
      category,
      startTime: formatMinutesToHHMM(roundTo5(startMin)),
      durationMinutes: clamp(dur, 10, 240),
      description,
      why,
      alarmEnabled,
      alarmLeadMinutes: customLead ?? (category === 'recovery' && startMin >= sleep - 60 ? 0 : lead),
    });
  };

  // --- MORNING ANCHOR ---
  let cursor = wake;
  const snoozeObstacle = profile.obstacles.includes('Snoozing alarms in the morning');
  const morningHydrateDur = scaleDuration(15, profile.intensity);
  push(
    snoozeObstacle ? 'Rise, Light & Hydrate (No Snooze)' : 'Wake, Sunlight & Hydration',
    'nutrition',
    cursor,
    morningHydrateDur,
    snoozeObstacle
      ? 'Place phone across the room, drink 500 ml water immediately, and get 5 min outdoor daylight.'
      : 'Drink 500 ml water with electrolytes, open blinds or step outside for natural light, zero social feeds.',
    'Daylight + hydration resets cortisol and stops grogginess faster than coffee.',
    autoAlarms,
    0
  );
  cursor += morningHydrateDur;

  // Clarity / mindfulness morning micro-anchor
  const morningMindDur = moreRest ? 20 : scaleDuration(15, profile.intensity);
  if (profile.mentalGoals.includes('clarity') || profile.mentalGoals.includes('calm') || profile.mentalGoals.includes('discipline') || moreRest) {
    push(
      profile.mentalGoals.includes('clarity') ? 'Top-3 Intention & Journal' : 'Morning Breathwork & Stillness',
      'mental',
      cursor,
      morningMindDur,
      profile.mentalGoals.includes('clarity')
        ? 'Write down the 1 non-negotiable outcome for today, 2 supportive tasks, and clear mental noise.'
        : '5 min slow nasal breathing (4s in, 6s out) and set a calm intention before screens touch your attention.',
      'Anchors executive control so you lead the day instead of reacting to notifications.',
      autoAlarms,
      0
    );
    cursor += morningMindDur;
  }

  // Morning Workout if enough space
  const workoutInfo = pickWorkoutCopy(profile);
  const workoutTargetDur = scaleDuration(profile.fitnessLevel === 'beginner' ? 30 : 40, profile.intensity);
  const commuteStart = workStart - commute;
  let scheduledWorkout = false;

  if (workoutPreference === 'morning' && cursor + workoutTargetDur + 25 <= commuteStart) {
    push(
      workoutInfo.title,
      'physical',
      cursor,
      workoutTargetDur,
      workoutInfo.description,
      workoutInfo.why,
      autoAlarms,
      lead
    );
    cursor += workoutTargetDur;
    scheduledWorkout = true;

    const showerAndFuel = Math.min(35, Math.max(20, commuteStart - cursor));
    push(
      'Shower & Protein Breakfast',
      'nutrition',
      cursor,
      showerAndFuel,
      'Rinse off (optional 30s cool finish) and eat a high-protein meal to stabilize blood sugar.',
      'Protein early prevents mid-morning brain fog and afternoon cravings.',
      autoAlarms,
      0
    );
    cursor += showerAndFuel;
  } else if (cursor + 20 <= commuteStart) {
    const breakfastDur = Math.min(30, Math.max(20, commuteStart - cursor));
    push(
      'Protein-Rich Breakfast & Prep',
      'nutrition',
      cursor,
      breakfastDur,
      'Fuel with protein, fiber, and healthy fats. Queue your workspace and fill a water bottle.',
      'Steady nutrition fuels morning focus without caffeine crashes.',
      autoAlarms,
      0
    );
    cursor += breakfastDur;
  }

  if (commute > 0) {
    push(
      'Commute (Audio Learning or Calm)',
      'recovery',
      commuteStart,
      commute,
      'Use travel time for a single podcast, audiobook chapter, or quiet music—skip doomscrolling.',
      'Turns passive transit into a consistent transition ritual into work mode.',
      autoAlarms,
      5
    );
  }

  // --- WORK / STUDY CORE ---
  const workSpan = workEnd - workStart;
  const middayAnchor = workStart + Math.round(workSpan * 0.45);
  const firstSprintDur = clamp(
    Math.min(strongMorningFocus ? 105 : 90, middayAnchor - workStart - 15),
    40,
    120
  );

  push(
    profile.workMode === 'student' ? 'Deep Study & Active Recall' : 'Deep Work Sprint (Priority #1)',
    'work',
    workStart,
    firstSprintDur,
    'Tackle your hardest cognitive task first. Silence chat/phone notifications and work in one full window.',
    profile.chronotype === 'morning'
      ? 'Capitalizes directly on your peak morning prefrontal clarity.'
      : 'Front-loading your top priority guarantees daily progress even if surprises appear later.',
    autoAlarms,
    lead
  );

  // Midday Lunch + reset
  const afternoonCrash = profile.obstacles.includes('Afternoon energy crash');
  const lunchDur = scaleDuration(40, profile.intensity);
  const lunchStart = clamp(Math.max(workStart + firstSprintDur + 10, middayAnchor - 10), workStart + 45, workEnd - 90);
  push(
    afternoonCrash ? 'Balanced Lunch & 10-Min Walk' : 'Mindful Lunch & Screen Break',
    'nutrition',
    lunchStart,
    lunchDur,
    'Step away from your desk. Focus on protein + greens, then walk 10 min outside to blunt the post-lunch dip.',
    'A short post-meal walk regulates glucose and recharges focus for the second half of the day.',
    autoAlarms,
    0
  );

  // Afternoon Reset if desired
  let afternoonStart = lunchStart + lunchDur;
  if ((moreRest || profile.mentalGoals.includes('calm') || afternoonCrash) && workEnd - afternoonStart >= 120) {
    const resetDur = moreRest ? 20 : 15;
    push(
      'Midday Eyes-Off Reset & Mobility',
      'physical',
      afternoonStart + 5,
      resetDur,
      'Neck/shoulder stretch, 20-20-20 eye rest, drink water, and take 10 slow breaths before diving back in.',
      'Prevents tension headaches and resets mental stamina without extra caffeine.',
      autoAlarms,
      0
    );
    afternoonStart += resetDur + 10;
  }

  // Second work block
  const remainingWork = workEnd - afternoonStart;
  if (remainingWork >= 45) {
    push(
      profile.workMode === 'student' ? 'Practice Problems & Review' : 'Collaborative Work & Shallow Tasks',
      'work',
      afternoonStart,
      Math.min(110, remainingWork),
      'Handle meetings, messages, admin, and reviews while wrapping loose ends cleanly.',
      'Batching shallow tasks preserves your high-focus hours for real needle-moving work.',
      autoAlarms,
      0
    );
  }

  // Work shutdown ritual
  push(
    'Work Shutdown & Tomorrow List',
    'mental',
    workEnd,
    15,
    'Close open tabs, write down the exact first step for tomorrow, and switch context intentionally.',
    'Stops work stress from leaking into your personal physical and recovery hours.',
    autoAlarms,
    0
  );

  // --- EVENING ---
  let eveningCursor = workEnd + 15;
  if (commute > 0) {
    push(
      'Commute Home & Decompress',
      'recovery',
      eveningCursor,
      commute,
      'Transition mentally out of work mode with music or quiet reflection.',
      'Protects your home hours as true recovery time.',
      autoAlarms,
      0
    );
    eveningCursor += commute;
  }

  if (!scheduledWorkout && sleep - eveningCursor >= workoutTargetDur + 90) {
    push(
      workoutInfo.title,
      'physical',
      eveningCursor + 10,
      workoutTargetDur,
      workoutInfo.description,
      workoutInfo.why,
      autoAlarms,
      lead
    );
    eveningCursor += workoutTargetDur + 20;
  }

  // Dinner
  const dinnerStart = clamp(eveningCursor + 10, workEnd + 25, sleep - 120);
  const adjustedDinnerStart =
    !scheduledWorkout && eveningCursor > workEnd + 30 ? dinnerStart : Math.max(dinnerStart, workEnd + 60);
  const dinnerDur = 40;
  push(
    'Dinner & Unhurried Pause',
    'nutrition',
    adjustedDinnerStart,
    dinnerDur,
    'Eat a balanced dinner at least 2 hours before sleep. Keep screens dim and chew slowly.',
    'Gives digestion time to finish before bedtime so deep sleep stays uninterrupted.',
    autoAlarms,
    0
  );

  // Dedicated Mental Growth / Reset block
  const mentalCopy = pickMentalBlockCopy(profile);
  const mentalEveningStart = adjustedDinnerStart + dinnerDur + 15;
  const mentalEveningDur = scaleDuration(moreRest ? 35 : 30, profile.intensity);
  if (sleep - mentalEveningStart >= mentalEveningDur + 40) {
    push(
      mentalCopy.title,
      'mental',
      mentalEveningStart,
      mentalEveningDur,
      mentalCopy.description,
      mentalCopy.why,
      autoAlarms,
      5
    );
  }

  // Wind-down & Digital Sunset
  const windDownDur = strictPhoneOff ? 50 : moreRest ? 45 : 35;
  const windDownStart = sleep - windDownDur;
  push(
    strictPhoneOff ? 'Digital Sunset & Wind-Down' : 'Evening Wind-Down Routine',
    'recovery',
    windDownStart,
    windDownDur,
    strictPhoneOff
      ? 'Put phone on charger outside arm’s reach, dim lights warm, stretch 5 min, and read fiction or journal.'
      : 'Dim lights, lower room temperature, prep clothes for tomorrow, and switch to calm offline time.',
    'Signals melatonin release so you fall asleep quickly and wake up naturally before your alarm.',
    autoAlarms,
    0
  );

  // Sleep anchor
  push(
    'Lights Out — Deep Sleep Window',
    'recovery',
    sleep,
    15,
    `Target ${Math.round(((sleep - wake) / 60) * 10) / 10} hours until ${formatMinutesToHHMM(wake)}. Keep alarms armed for tomorrow.`,
    'Sleep is the foundation multiplier for both physical recovery and emotional focus.',
    autoAlarms,
    0
  );

  // Sort chronologically starting from wake time
  const sorted = rawBlocks
    .map((b, idx) => ({
      ...b,
      id: uid('blk', idx),
      completed: false,
      sortKey: (parseTimeToMinutes(b.startTime) - (wake % 1440) + 1440) % 1440,
    }))
    .sort((a, b) => a.sortKey - b.sortKey)
    .map(({ sortKey: _sortKey, ...rest }) => rest);

  // Avoid duplicate/overlapping start timestamps subtly
  const physicalCount = sorted.filter((b) => b.category === 'physical').length;
  const mentalCount = sorted.filter((b) => b.category === 'mental').length;
  const sleepHours = Math.round(((sleep - wake) / 60) * 10) / 10;

  const displayName = profile.name.trim() ? `${profile.name.trim()}’s ` : 'Your ';
  const headline = `${displayName}${
    profile.intensity === 'ambitious'
      ? 'High-Performance'
      : profile.intensity === 'gentle'
        ? 'Sustainable'
        : 'Balanced'
  } Daily Rhythm`;

  const summary = `Built around your ${profile.chronotype === 'morning' ? 'morning peak' : profile.chronotype === 'evening' ? 'evening energy' : 'steady energy'}, ${formatMinutesToHHMM(workStart)}–${formatMinutesToHHMM(workEnd)} work window, and ${sleepHours}h sleep target. Includes ${physicalCount} physical anchor${physicalCount === 1 ? '' : 's'} and ${mentalCount} mental growth block${mentalCount === 1 ? '' : 's'}.`;

  const coachingTips: string[] = [
    `Enable phone notifications & alarm sound once so Cadence can alert you automatically for each active block.`,
    `Export the .ics calendar file once to back up these exact alarms natively on iPhone or Android even when your browser is closed.`,
    profile.obstacles.includes('Snoozing alarms in the morning')
      ? `For snoozing: keep your phone charging 3 steps away from bed and drink water within 60 seconds of waking.`
      : `Keep the first 20 minutes after waking completely feed-free to protect your dopamine baseline all day.`,
  ];

  const history = [...(options?.previousHistory ?? [])];
  if (options?.refinement) {
    history.unshift(options.refinement);
  }

  return {
    id: `plan-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    generatedBy: 'cadence-engine',
    headline,
    summary,
    coachingTips: coachingTips.slice(0, 3),
    blocks: sorted,
    refinementHistory: history.slice(0, 4),
  };
}

export async function generateRoutineWithAI(
  profile: UserProfile,
  options: {
    geminiApiKey?: string;
    autoAlarms: boolean;
    defaultLeadMinutes: number;
    refinement?: string;
    previousHistory?: string[];
  }
): Promise<RoutinePlan> {
  const apiKey = options.geminiApiKey?.trim();
  if (!apiKey) {
    return buildCadenceRoutine(profile, options);
  }

  const prompt = `You are Cadence, an expert behavioral scientist and daily routine designer.
Design a realistic, well-paced single-day routine based on this user profile:
${JSON.stringify(profile, null, 2)}
${options.refinement ? `User refinement request: "${options.refinement}"` : ''}

Rules:
- Return ONLY valid JSON (no markdown fences).
- Include 10 to 13 chronological blocks covering wake time through bedtime.
- Do not overlap times. Keep durations practical (10 to 120 min).
- Categories must be one of: "physical", "mental", "work", "nutrition", "recovery".
- Every time must be 24-hour "HH:MM".
- Format:
{
  "headline": "Short motivating title",
  "summary": "1-2 sentences explaining why this fits their goals and energy",
  "coachingTips": ["tip 1", "tip 2", "tip 3"],
  "blocks": [
    {
      "title": "Block title",
      "category": "physical",
      "startTime": "06:30",
      "durationMinutes": 30,
      "description": "Concrete actionable instruction",
      "why": "Short science/goal rationale"
    }
  ]
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API returned ${response.status}`);
    }

    const data = await response.json();
    const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      headline?: string;
      summary?: string;
      coachingTips?: string[];
      blocks?: Array<{
        title: string;
        category: BlockCategory;
        startTime: string;
        durationMinutes: number;
        description: string;
        why: string;
      }>;
    };

    if (!Array.isArray(parsed.blocks) || parsed.blocks.length < 4) {
      throw new Error('Incomplete AI response');
    }

    const validCategories: BlockCategory[] = ['physical', 'mental', 'work', 'nutrition', 'recovery'];
    const blocks: RoutineBlock[] = parsed.blocks.map((b, idx) => {
      const cat = validCategories.includes(b.category) ? b.category : 'work';
      const startTime = /^\d{2}:\d{2}$/.test(b.startTime) ? b.startTime : '08:00';
      return {
        id: uid('ai', idx),
        title: String(b.title || 'Routine Block'),
        category: cat,
        startTime,
        durationMinutes: clamp(Number(b.durationMinutes) || 30, 10, 240),
        description: String(b.description || ''),
        why: String(b.why || ''),
        alarmEnabled: options.autoAlarms,
        alarmLeadMinutes: options.defaultLeadMinutes,
        completed: false,
      };
    });

    const history = [...(options.previousHistory ?? [])];
    if (options.refinement) history.unshift(options.refinement);

    return {
      id: `plan-ai-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      generatedBy: 'gemini-ai',
      headline: parsed.headline || 'Your AI Daily Rhythm',
      summary: parsed.summary || 'Tailored with Gemini AI to match your schedule and goals.',
      coachingTips: Array.isArray(parsed.coachingTips) ? parsed.coachingTips.slice(0, 3) : [],
      blocks,
      refinementHistory: history.slice(0, 4),
    };
  } catch {
    // Graceful fallback to built-in planner so users are never stuck
    return buildCadenceRoutine(profile, options);
  }
}
