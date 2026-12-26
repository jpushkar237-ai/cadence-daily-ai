# Cadence — AI Daily Routine & Smart Alarms

A responsive web app and installable PWA that asks about your daily schedule and physical/mental goals, generates a personalized daily routine with AI, and manages smart alarms with phone notification permissions and native calendar sync.

## Features

- **4-Step Daily Life & Goals Assessment**: Wake/sleep window, work/study hours, commute, energy chronotype, physical & mental goals, baseline fitness, obstacles, and intensity preference.
- **AI Routine Planner Engine**: Works immediately offline via the built-in chronotype-aware engine, supports live natural-language refinements (*"Move workout to evening"*, *"Add more rest & breathing"*, etc.), and optionally connects to Gemini (`gemini-2.0-flash`) with your own API key stored locally in browser `localStorage`.
- **Smart Alarms & Phone Permissions**: Requests browser/phone Notification permission, unlocks synthesized Web Audio alarm tones (`Warm Chime`, `Sunrise`, `Crisp Pulse`), supports Screen Wake Lock & vibration, snooze/dismiss overlay, and a 5-second test alarm.
- **Native Phone Fallback**: One-tap `.ics` Calendar export with daily repeating `VALARM` reminders (fires even when the browser is closed), clipboard schedule copy, and Android Clock intent shortcuts.
- **Installable PWA**: Includes `manifest.json` and a service worker (`sw.js`).

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```
