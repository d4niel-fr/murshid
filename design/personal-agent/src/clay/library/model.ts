import { clock, rankListings } from '@murshid/core/compass';
import { editedWeek, student, type Week } from '@/components/judges/week';
import { reviewed } from '@/components/manager/organizers';
import { dateLabel, route } from '@/components/agent/decisions';
import { studentCv, type AgentFile } from '@/components/agent/documents';
import { accept, dates, formatDay, titleFor, type Offer } from '../../plan';

export type StoredFile = Readonly<{ id: number; doc: AgentFile }>;
export type CvInput = { name: string; project: string; note: string };

// In-memory drafts never enter the week, chat history, localStorage or a staff projection.
let files: StoredFile[] = [];
let sequence = 0;
export const fileList = (): readonly StoredFile[] => files;
export function clearLibrary() {
  files = [];
}
export function removeFile(id: number) {
  files = files.filter((f) => f.id !== id);
}
export function saveFile(doc: AgentFile, id?: number) {
  if (validate(doc)) return;
  const file = { id: id ?? ++sequence, doc };
  files = [file, ...files.filter((f) => f.id !== file.id)];
  return file;
}

const blocked = (s: string, ar: boolean) => route(s, ar).kind === 'safety';
export function validate(doc: AgentFile) {
  const fields = [doc.title, doc.subtitle, ...doc.sections.flatMap((s) => [s.heading, s.body])];
  if (fields.some((s) => blocked(s, doc.ar))) return 'safety';
  if (!doc.title.trim() || !doc.sections.length || doc.sections.some((s) => !s.body.trim())) return 'empty';
}

export function unsafeCv({ name, project, note }: CvInput, ar: boolean) {
  return [name, project, note, project + '\n' + note].some((s) => blocked(s, ar));
}

export function cvDraft(input: CvInput, history: string[], confirmed: boolean, ar: boolean) {
  if (!confirmed || unsafeCv(input, ar)) return;
  const project = input.project.trim(),
    note = input.note.trim();
  if (!note && (project || !history.length)) return;
  const entries = note ? [...history, project ? project + '\n' + note : note] : history;
  if (entries.some((s) => !s.trim() || blocked(s, ar))) return;
  return studentCv(input.name, entries, ar);
}

export function listings(w: Week) {
  const v = student(w);
  return rankListings([...v.events, ...reviewed], v.journal, v.now, v.profile);
}

// A proposal can be printed, but only the enclosing conversation can approve it.
// Reject a stale proposal instead of silently printing a different week under its title.
export function studyPlan(w: Week, ar: boolean, proposed?: Offer): AgentFile | undefined {
  const source = proposed ? accept(w, proposed) : w;
  if (proposed && source === w) return;
  // The scheduler looks a month ahead. Keep the document inside its printed date range.
  const { blocks, conflicts } = editedWeek(source);
  const sections: AgentFile['sections'] = [];
  for (const day of dates) {
    const rows = blocks
      .filter((b) => b.date === day)
      .map((b) => clock(b.at) + ' – ' + clock(b.end) + '   ' + titleFor(b.task.title, ar));
    if (rows.length) sections.push({ heading: dateLabel(day, ar), body: rows.join('\n') });
  }
  const unresolved = conflicts.filter((c) => c.task.due <= dates[6]);
  if (unresolved.length)
    sections.push({
      heading: ar ? 'تحتاج مراجعة' : 'Needs review',
      body: unresolved
        .map((c) => titleFor(c.task.title, ar) + ' · ' + c.minutes + (ar ? ' دقيقة' : ' min'))
        .join('\n'),
    });
  if (!sections.length) return;
  const label = proposed ? (ar ? 'خطة مقترحة' : 'Proposed plan') : ar ? 'التقويم المحفوظ' : 'Saved calendar';
  const span = formatDay(dates[0], ar) + ' – ' + formatDay(dates[6], ar);
  return {
    kind: 'week',
    ar,
    sections,
    title: ar ? 'خطتي الدراسية' : 'My study plan',
    subtitle: [label, span, ar ? 'بتوقيت دبي' : 'Dubai time'].join(' · '),
  };
}
