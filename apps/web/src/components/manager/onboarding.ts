/** First steps a new student takes, remembered per person in this browser. */
export const STEPS = ['ask', 'own', 'rhythm', 'explore', 'load'] as const;
export type Step = (typeof STEPS)[number];
const key = (who: string) => 'murshid:get-started:' + who;
export const EVENT = 'murshid:get-started';

export function readSteps(who: string): { done: Step[]; hidden: boolean } {
  try {
    const raw = JSON.parse(localStorage.getItem(key(who)) || '{}');
    return { done: Array.isArray(raw.done) ? raw.done.filter((x: string) => (STEPS as readonly string[]).includes(x)) : [], hidden: Boolean(raw.hidden) };
  } catch {
    return { done: [], hidden: false };
  }
}

function write(who: string, next: { done: Step[]; hidden: boolean }) {
  try {
    localStorage.setItem(key(who), JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

export function markStep(who: string, step: Step) {
  const now = readSteps(who);
  if (!now.done.includes(step)) write(who, { ...now, done: [...now.done, step] });
}

export function hideSteps(who: string, hidden = true) {
  write(who, { ...readSteps(who), hidden });
}
