import { Mascot, type MascotMood, type MascotVariant } from './clay/Mascot';

export { Activity } from './clay/activity/Activity';
export { Dots } from './clay/activity/Dots';
export { IntroActivity } from './clay/activity/IntroActivity';
export { Receipt, SourceIcons } from './clay/activity/Receipt';

export type Mood = MascotMood | 'listening' | 'happy';
export type Localise = (en: string, arabic: string) => string;
export type Role = 'student' | 'teacher' | 'admin';
export function Murshid({
  mood,
  variant = 'peach',
  size = 92,
}: {
  mood: Mood;
  length?: number;
  size?: number;
  variant?: MascotVariant;
}) {
  return (
    <Mascot
      variant={variant}
      mood={mood === 'happy' ? 'saved' : mood === 'listening' ? 'reading' : mood}
      size={size}
    />
  );
}
