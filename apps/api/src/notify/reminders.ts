import { addDays, dubaiDate } from '../lib/time';
import { assignedTo, streamItems, streamsOf, weeklyReport } from '../schools/engine';
import type { SchoolStore } from '../schools/store';
import type { DemoStore } from '../v1/store';
import type { NotificationHub } from './hub';

// Shared by the authenticated API route and Supabase scheduler. Run inside a durable transaction.
export function dailyReminders(schools: SchoolStore, store: DemoStore, hub: NotificationHub, now: Date) {
  const today = dubaiDate(now); const tomorrow = addDays(today, 1);
  const sent = hub.sentKeys;
  let reminders = 0; let summaries = 0;
  for (const org of schools.orgs.filter((o) => o.real && o.kind === 'school')) {
    const school = schools.school(org.id);
    for (const r of school.roster.filter((x) => x.appId)) {
      for (const st of streamsOf(school, r.id)) {
        for (const it of streamItems(school, st, today).filter((x) => x.posted && x.dueDate === tomorrow)) {
          if (!assignedTo(it, r.id) || (it.source === 'teams' && !it.audienceChecked)) continue;
          if (schools.classroom.handins[it.id]?.[r.id]) continue;
          const k = `due:${it.id}:${r.id}`; if (sent[k]) continue;
          sent[k] = today; reminders++;
          hub.notify(r.appId!, { kind: 'reminder', title: `Due tomorrow: ${it.title}`, body: `${st.name} · ${it.dueTime}`, url: it.source === 'teams' ? '/workspace' : `/app/school/assignments/${encodeURIComponent(it.id)}` });
        }
      }
    }
  }
  // Sunday (Dubai): the week for each parent
  if (new Date(`${today}T12:00:00Z`).getUTCDay() === 0) {
    for (const acc of schools.accounts.filter((a) => a.role === 'parent' && a.studentIds.length)) {
      for (const id of acc.studentIds) {
        const k = `week:${today}:${acc.id}:${id}`; if (sent[k] || !store.has(id)) continue;
        sent[k] = today;
        const r = schools.rosterByApp(id);
        const summary = r ? weeklyReport(schools.school(r.orgId), r, today, 18 * 60).summary : `${store.view(id, now).profile.preferredName}'s week is ready in Murshid.`;
        hub.notify(acc.id, { kind: 'weekly', title: `${store.view(id, now).profile.preferredName}'s week`, body: summary, url: '/app' });
        summaries++;
      }
    }
  }
  // forget sends older than three weeks
  for (const [k, d] of Object.entries(sent)) if (d < addDays(today, -21)) delete sent[k];
  return { ok: true, reminders, summaries };
}
