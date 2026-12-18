/**
 * Microsoft 365 for real schools (on when MS_CLIENT_ID and MS_CLIENT_SECRET are set). People sign in with their school
 * Microsoft account through Supabase (the Azure provider). This connector is the school-wide part: the school's IT
 * admin approves Murshid once for their tenant (admin consent), then Murshid reads Teams classes, their teachers and
 * students, and assignments with Microsoft Graph (app permissions EduRoster.Read.All, EduAssignments.ReadBasic.All,
 * User.Read.All), and fills the same records the school admin can also edit by hand.
 */
import { gst, clock } from '@murshid/core/compass';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { realRosterStudent } from './accounts';
import { SUBJECT_IDS, type Org, type Stream, type SubjectId } from './catalog';
import type { WorkItem } from './engine';
import type { SchoolStore } from './store';

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;
export interface GraphConfig { clientId: string; clientSecret: string; redirectUri: string; stateSecret: string }

export function graphFromEnv(env: Record<string, string | undefined>): GraphConfig | null {
  const clientId = env.MS_CLIENT_ID?.trim(); const clientSecret = env.MS_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const api = (env.PUBLIC_API_URL?.trim() || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}/api` : 'http://localhost:8787')).replace(/\/+$/, '');
  return { clientId, clientSecret, redirectUri: env.MS_CONSENT_REDIRECT_URI?.trim() || `${api}/auth/microsoft/consent-callback`, stateSecret: env.MS_STATE_SECRET?.trim() || clientSecret };
}

/** Guess the subject from a class name ("Grade 10 Physics - 10B" -> physics). */
export function subjectFromName(name: string): SubjectId {
  const n = name.toLowerCase();
  const pairs: [RegExp, SubjectId][] = [
    [/math/, 'maths'], [/physic/, 'physics'], [/chem/, 'chemistry'], [/bio/, 'biology'], [/econ/, 'economics'], [/business/, 'business'],
    [/comput|ict|\bcs\b|coding/, 'cs'], [/arab|عرب/, 'arabic'], [/islam/, 'islamic'], [/social|moral/, 'social'], [/french/, 'french'], [/histor/, 'history'],
    [/geog/, 'geography'], [/science/, 'science'], [/\bpe\b|physical/, 'pe'], [/\bart\b|design/, 'art'], [/music/, 'music'], [/english|literature/, 'english'],
  ];
  return pairs.find(([re]) => re.test(n))?.[1] ?? 'other';
}

export class GraphConnector {
  constructor(readonly cfg: GraphConfig, private f: FetchLike = fetch) {}

  /** A tamper-proof state for the consent round trip (which school, and when). */
  state(orgId: string, now = Date.now()) {
    const body = `${orgId}.${now}`;
    return `${body}.${createHmac('sha256', this.cfg.stateSecret).update(body).digest('base64url')}`;
  }
  readState(state: string, now = Date.now()): string | null {
    const parts = state.split('.'); if (parts.length !== 3) return null;
    const [orgId, at, sig] = parts as [string, string, string];
    const want = createHmac('sha256', this.cfg.stateSecret).update(`${orgId}.${at}`).digest('base64url');
    const a = Buffer.from(sig); const b = Buffer.from(want);
    if (a.length !== b.length || !timingSafeEqual(a, b) || now - Number(at) > 30 * 60_000) return null;
    return orgId;
  }
  consentUrl(orgId: string) {
    const q = new URLSearchParams({ client_id: this.cfg.clientId, redirect_uri: this.cfg.redirectUri, state: this.state(orgId) });
    return `https://login.microsoftonline.com/organizations/adminconsent?${q}`;
  }

  private async token(tenant: string): Promise<string> {
    const res = await this.f(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.cfg.clientId, client_secret: this.cfg.clientSecret, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }).toString(),
    });
    const j = (await res.json().catch(() => ({}))) as { access_token?: string; error_description?: string };
    if (!res.ok || !j.access_token) throw new Error(`Microsoft sign-in for the school failed: ${j.error_description?.split('\n')[0] ?? res.status}`);
    return j.access_token;
  }
  /** Every page of a Graph list. */
  private async all<T>(tok: string, url: string, max = 50): Promise<T[]> {
    const out: T[] = []; let next: string | undefined = url;
    for (let i = 0; next && i < max; i++) {
      const res = await this.f(next, { headers: { authorization: `Bearer ${tok}` } });
      if (!res.ok) throw new Error(`Microsoft Graph ${res.status} for ${new URL(next).pathname}`);
      const j = (await res.json()) as { value: T[]; '@odata.nextLink'?: string };
      out.push(...j.value); next = j['@odata.nextLink'];
      // the token goes with every page: only ever to Microsoft Graph itself
      if (next && !next.startsWith('https://graph.microsoft.com/')) throw new Error('Unexpected Graph host');
    }
    if(next) throw new Error('Incomplete Graph snapshot');
    return out;
  }

  /** Read Teams classes, teachers, students and assignments into the school (replace membership and assignment audiences from complete snapshots). */
  async sync(schools: SchoolStore, org: Org, today: string) {
    const tenant = org.microsoft?.tenantId; if (!tenant) throw new Error('the school has not approved Murshid in Microsoft yet');
    const tok = await this.token(tenant);
    type U = { id: string; displayName: string; mail?: string | null; userPrincipalName?: string };
    const email = (u: U) => (u.mail || u.userPrincipalName || '').toLowerCase();
    const classes = await this.all<{ id: string; displayName: string }>(tok, 'https://graph.microsoft.com/v1.0/education/classes?$select=id,displayName');
    let teachers = 0; let students = 0; let assignments = 0;
    const current = new Set<string>();
    if (classes.length>400) throw new Error('Split this school into smaller sync batches');
    for (const k of classes) {
      const [ts, ms] = await Promise.all([
        this.all<U>(tok, `https://graph.microsoft.com/v1.0/education/classes/${k.id}/teachers?$select=id,displayName,mail,userPrincipalName`),
        this.all<U>(tok, `https://graph.microsoft.com/v1.0/education/classes/${k.id}/members?$select=id,displayName,mail,userPrincipalName`),
      ]);
      for(const t of ts.filter(t=>email(t))){
        if(!schools.teachers.some(x=>x.orgId===org.id && x.email.toLowerCase()===email(t))){
          schools.teachers.push({id:schools.nextId('tch'),orgId:org.id,name:t.displayName,email:email(t),subject:subjectFromName(k.displayName),portal:true});teachers++;
        }
      }
      const lead = ts.find(t=>email(t));
      const teacher = lead ? schools.teachers.find((t) => t.orgId === org.id && t.email.toLowerCase() === email(lead)) : undefined;
      if (!teacher) continue;
      let st = schools.streams.find((s) => s.orgId === org.id && s.teamsClassId === k.id);
      if (!st) { st = { id: schools.nextId('cls'), orgId: org.id, subject: subjectFromName(k.displayName), teacherId: '', name: k.displayName, setDays: [1, 3], minutes: 40, teamsClassId: k.id } as Stream; schools.streams.push(st); }
      else { st.name = k.displayName; if(!st.supervisorAssigned) st.teacherId = ''; }
      current.add(st.id);
      st.graphManaged=true; st.graphInactive=false;
      const memberIds = new Set<string>();
      const recipients = new Map<string,string>();
      for (const m of ms.filter((x) => !ts.some((t) => t.id === x.id))) {
        const e = email(m); if (!e) continue;
        let r = schools.roster.find((x) => x.orgId === org.id && x.email?.toLowerCase() === e);
        if (!r) { r = realRosterStudent(schools, org.id, { name: m.displayName, grade: Number(/\b(\d{1,2})\b/.exec(k.displayName)?.[1]) || 10, email: e }); schools.roster.push(r); students++; }
        memberIds.add(r.id); recipients.set(m.id,r.id);
      }
      schools.members[st.id] = [...memberIds];
      // published assignments come in as work in Murshid (once each)
      const work = await this.all<{ id: string; displayName: string; dueDateTime?: string | null; status?: string; webUrl?: string; assignTo?: { '@odata.type'?:string; recipients?:string[] }; instructions?: { content?: string } }>(tok, `https://graph.microsoft.com/v1.0/education/classes/${k.id}/assignments?$select=id,displayName,dueDateTime,status,instructions,assignTo,webUrl`, 50);
      const live=new Set<string>();
      for (const a of work.filter((x) => x.status === 'assigned' && x.dueDateTime)) {
        const id = `${st.id}-teams-${a.id}`;
        const audience = a.assignTo?.['@odata.type']?.replace(/^#/,'');
        const assignees = audience==='microsoft.graph.educationAssignmentClassRecipient'?null:
          audience==='microsoft.graph.educationAssignmentIndividualRecipient' ? (a.assignTo?.recipients??[]).flatMap(x=>recipients.get(x)??[]) : [];
        if(assignees && !assignees.length)continue;
        const instant=new Date(a.dueDateTime!);
        if(!Number.isFinite(+instant))continue;
        const {day:due,minute}=gst(instant);
        const prev=schools.postedById.get(id);
        if (due < today && !prev) continue;
        live.add(id);
        const teamsUrl=a.webUrl && /^https:\/\/teams\.(microsoft\.com|cloud\.microsoft)\//i.test(a.webUrl)?a.webUrl:undefined;
        const item: WorkItem = { id, streamId: st.id, subject: st.subject, teacherId: st.teacherId, title: a.displayName.slice(0, 140), instructions: (a.instructions?.content ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1000) || null,
          assignees, teamsUrl, audienceChecked:true, setDate: prev?.setDate??today, dueDate: due, dueTime: clock(minute), minutes: st.minutes, source: 'teams', posted: true, createdAt: prev?.createdAt??new Date().toISOString() };
        if(prev){Object.assign(prev,item);continue}
        schools.posted.push(item); schools.postedById.set(item.id, item); assignments++;
      }
      for(let i=schools.posted.length-1;i>=0;i--){
        const old=schools.posted[i]!;
        if(old.streamId===st.id && old.source==='teams'&&!live.has(old.id)){
          schools.posted.splice(i,1);schools.postedById.delete(old.id);
        }
      }
    }
    // Revoke access after a complete class snapshot. Keep the class ID for a later reactivation.
    for(const old of schools.streams.filter(k=>k.orgId===org.id&&k.graphManaged&&!current.has(k.id))){
      schools.members[old.id]=[];
      old.teacherId='';old.graphInactive=true;
      old.supervisorAssigned=false;
      for(let i=schools.posted.length-1;i>=0;i--){
        const item=schools.posted[i]!;
        if(item.streamId===old.id&&item.source==='teams'){schools.posted.splice(i,1);schools.postedById.delete(item.id)}
      }
    }
    return { classes: classes.length, teachers, students, assignments };
  }
}

export const SUBJECTS = SUBJECT_IDS;
