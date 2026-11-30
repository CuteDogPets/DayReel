import { fromKey, type DayKey } from './dates';

const PROMPTS = [
  'Show the view from where you are right now',
  "What are you eating or drinking today?",
  'Film something that made you smile',
  'Who did you spend time with today?',
  'Capture the sky',
  'Show your feet and where they are standing',
  'Something you have never filmed before',
  'Your workspace, exactly as it is',
  'Something that is moving',
  'The best thing you saw today',
  'Your favourite corner of home',
  'A sound you want to remember (point at it!)',
  'Something green',
  'Your way home',
  'A tiny detail most people would miss',
  'What does your evening look like?',
  'Something you are proud of today',
  'A face you love (ask first!)',
  'Your current guilty pleasure',
  'Light and shadows',
  'Something that smells good',
  'Your pet, your plant, or your coffee',
  'What you are reading, watching or listening to',
  'Something old',
  'Your hands doing something',
  'The weather today',
  'Something you want to remember a year from now',
  'Hello from your morning',
  'A mess (it counts!)',
  'Something that made today different',
];

/** Same prompt for everyone on the same day. */
export function promptFor(date: DayKey): string {
  const d = fromKey(date);
  const dayOfYear = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
  return PROMPTS[dayOfYear % PROMPTS.length];
}
