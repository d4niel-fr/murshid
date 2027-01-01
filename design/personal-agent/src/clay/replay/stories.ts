// Only the review captions and pacing are scripted. Planner operations apply to
// copies of the fictional week, never to the state of the interactive preview.
import { dayLabel, openWeek, propose, type Week } from '@/components/judges/week';
import { accept, clubOffer, reportOffer, resolveReply, time, undo, type Offer } from '../../plan';
import type { Localise } from '../../Presence';
import { intro, type Turn } from '../ConversationModel';
import { insightAnswer, insightData } from '../insights/data';
import { visualRequest } from '../visual-request';
import type { ClayIconName } from '../icons';
import type { MascotMood } from '../Mascot';

export const english: Localise = (en) => en;
type Scene = {
  ms: number;
  title: string;
  copy: string;
  mood: MascotMood;
  turn: Turn;
  greeting?: boolean;
  draft?: string;
  proposal?: Offer;
  saved?: boolean;
};

function story(name: string, icon: ClayIconName, scenes: Scene[]) {
  let duration = 0;
  const steps = scenes.map((scene) => {
    const start = duration;
    duration += scene.ms;
    return { ...scene, start, end: duration };
  });
  return { name, icon, steps, duration };
}

const week = openWeek();
const report = reportOffer(week)!;
const minutes = report.primary.slots.reduce((sum, slot) => sum + slot.end - slot.at, 0);
const request = 'Can you help me plan my physics lab report?';
const pottery = 'I’ve got pottery until 7 tonight. Can we start after that?';
const update = resolveReply(
  week,
  { source: 'offline', text: '' },
  propose(week, pottery, false),
  pottery,
  false,
  minutes,
  report,
);
const later = update.offer!;
const restored = reportOffer(undo(accept(week, later)))!;
const approved = accept(week, report);
const invite = clubOffer(approved)!;
const [club, moved] = invite.changes;
const question = 'Which evenings have the most free time this week? Show me a chart.';
const spec = visualRequest(question)!.fallback;
const { days } = insightData(approved);

const welcome: Scene = {
  ms: 2100,
  title: 'After school.',
  copy: 'Sam opens a new conversation. He decides what to ask about first.',
  mood: 'idle',
  greeting: true,
  turn: { messages: ['What’s on your mind, Sam?'] },
};
const planning: Scene[] = [
  welcome,
  {
    ...welcome,
    ms: 2900,
    title: 'Sam asks.',
    copy: 'Sam asks for help planning his physics report. He can use his own words.',
    mood: 'reading',
    draft: request,
  },
  checking(
    request,
    ['Found the ' + minutes + ' min lab report in Teams', 'Checked your study hours'],
    'Murshid checks the assignment and looks for time before the deadline.',
  ),
];
const first: Scene = {
  ms: 4500,
  title: 'A free evening.',
  copy: 'The report fits after family time tonight. Sam can check each session and both breaks before he decides.',
  mood: 'speaking',
  proposal: report,
  turn: { ...intro(week, 'student', english, false, report), question: request },
};

function checking(message: string, steps: string[], copy: string): Scene {
  return {
    ms: 2600,
    title: 'A closer look.',
    copy,
    mood: 'thinking',
    turn: { question: message, messages: [], steps, pending: true },
  };
}

function saved(before: Week, proposal: Offer, title: string, copy: string): Scene {
  const after = accept(before, proposal);
  if (after === before) throw new Error('The sample plan no longer fits this story.');
  const last = proposal.changes.at(-1)!;
  return {
    ms: 3700,
    title,
    copy,
    mood: 'saved',
    proposal,
    saved: true,
    turn: {
      question: proposal.invite ? 'Update my week' : 'Add to calendar',
      messages: [
        proposal.invite
          ? 'You’re set for both. Your lab report is still due ' +
            dayLabel(last.due!, false) +
            ' at ' +
            time(last.by!) +
            '.'
          : 'Done, Sam. Your first session starts at ' +
            time(proposal.primary.start) +
            '. You’ll finish by ' +
            time(last.end) +
            '.',
      ],
    },
  };
}
const original = saved(
  week,
  report,
  'A plan for tonight.',
  'Sam adds the original sessions to his sample calendar.',
);

export const stories = [
  story('After pottery', 'physics', [
    ...planning,
    first,
    {
      ...first,
      ms: 3500,
      title: 'Pottery runs late.',
      copy: 'Sam asks for a later start in his own words. He can leave the rest of the plan to Murshid.',
      mood: 'reading',
      draft: pottery,
    },
    checking(
      pottery,
      ['Found the ' + minutes + ' min lab report', 'Checked your study hours'],
      'Murshid checks how much time is left after pottery. The calendar stays as it was.',
    ),
    {
      ms: 4400,
      title: 'After pottery.',
      copy:
        'Starting at ' +
        time(later.primary.start) +
        ' leaves room for both breaks before Sam finishes at ' +
        time(later.primary.end) +
        '.',
      mood: 'question',
      turn: { question: pottery, messages: [update.answer] },
      proposal: later,
    },
    saved(
      week,
      later,
      'Sam decides.',
      'Only the sessions Sam approved go into his week. He can still undo the change.',
    ),
    {
      ms: 3200,
      title: 'Back to the start.',
      copy:
        'Undo restores the previous calendar. The ' +
        time(restored.primary.start) +
        ' start is a suggestion again.',
      mood: 'idle',
      turn: { question: 'Undo', messages: ['I restored your previous calendar.'] },
      proposal: restored,
    },
  ]),
  story('Robotics invite', 'robotics', [
    ...planning,
    first,
    original,
    {
      ms: 5800,
      title: 'A clash at six.',
      copy: 'Robotics overlaps the first hour of physics. Sam can see both changes before accepting the invitation.',
      mood: 'reading',
      proposal: invite,
      turn: {
        invite: true,
        messages: [
          'Sam, robotics club starts at ' + time(club.start) + '. That overlaps your first hour of physics.',
          'If we move physics to ' +
            time(moved.start, false, false) +
            ', you can do both and finish by ' +
            time(moved.end) +
            '.',
        ],
      },
    },
    saved(
      approved,
      invite,
      'Room for both.',
      'One approval adds robotics and moves the report. No reply goes to the school.',
    ),
  ]),
  story('Free time', 'insights', [
    welcome,
    {
      ...welcome,
      ms: 3800,
      title: 'Which evening?',
      copy: 'Sam wants to compare his free time across the week, now that physics is on his calendar.',
      mood: 'reading',
      draft: question,
    },
    checking(
      question,
      ['Checked ' + days.length + ' days', 'Counted open minutes during study hours'],
      'Murshid counts the gaps in Sam’s saved week, leaving out busy time and breaks.',
    ),
    {
      ms: 7300,
      title: 'The week in view.',
      copy: 'The bars show study time and open time on the same scale. Asking for a chart leaves the week unchanged.',
      mood: 'speaking',
      turn: {
        question,
        messages: [insightAnswer(approved, spec, false)],
        visual: { spec, week: approved, origin: 'local' },
      },
    },
  ]),
];

export type Story = (typeof stories)[number];
export type Step = Story['steps'][number];

// Scrubbing backward, pausing mid-sentence and playing forward use one clock.
export function frameAt(story: Story, position: number, reduced = false) {
  const found = story.steps.findIndex((step) => position < step.end);
  const index = found < 0 ? story.steps.length - 1 : found;
  const step = story.steps[index];
  const elapsed = Math.max(0, position - step.start);
  const length = step.draft?.length ?? 0;
  const letters = reduced ? length : Math.min(length, 1 + Math.floor(elapsed / 41));
  const total = step.turn.steps?.length ?? 0;
  const mood = step.mood === 'speaking' && elapsed > 1600 ? 'idle' : step.mood;
  const reveal = reduced || elapsed >= 1750;
  const pressing = !reduced && !!story.steps[index + 1]?.saved && !step.saved && position >= step.end - 550;
  return {
    index,
    step,
    mood,
    reveal,
    pressing,
    field: step.draft?.slice(0, letters) ?? '',
    checks: reduced ? total : Math.min(total, Math.floor(elapsed / 750)),
  };
}
