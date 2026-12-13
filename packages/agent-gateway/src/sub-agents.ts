/**
 * Murshid's specialist sub-agents: each has its own system prompt, its own tools and its own model preference from
 * the free OpenRouter chain. The orchestrator (orchestrator.ts) routes a request to one or more of them.
 *
 * Tools are declared here (OpenAI function schemas) and implemented by the host (apps/api), which owns the data.
 * Every read tool returns `{ summary: string, ... }`: the summary is what the rule-based fallback says when the
 * models are unavailable, so the fallback still answers from real data.
 */
import type { OpenAITool } from './provider.js';
import { FREE_MODEL, OPENROUTER_FREE_MODELS } from './provider.js';

/** "Add revise trigonometry for 30 minutes tomorrow": a plain "add …" with a day, time or length is one planner item. */
export const QUICK_ADD_RE = /^\s*(please\s+)?(can you\s+)?add\s+(?!(it|this|that|them)\b)\S.{1,80}?\b(today|tonight|tomorrow|(on |next |this )?(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?)(day)?|at \d{1,2}(:\d{2})?\s*(am|pm)?|for \d+\s*(m|mins?|minutes?|h|hrs?|hours?))\b/i;
/** Any request to put one item in the plan: "add a task …", "remind me …", "add it to my planner", or a quick add. */
export const ADD_ITEM_RE = new RegExp(`\\b(add (a |an )?(task|reminder|to-?do)|remind me|(add|put) (it|this|that|them) (to|in|on|into) my (plan|planner|calendar|list|to-?do( list)?))\\b|${QUICK_ADD_RE.source}|^\\s*(من فضلك\\s+)?(أضف|اضف|ضع|ذكرني|ذكّرني)`, 'i');


export const SUB_AGENT_IDS = ['academics', 'sports', 'opportunities', 'career', 'planner', 'business', 'wellbeing', 'general'] as const;
export type SubAgentId = (typeof SUB_AGENT_IDS)[number];

export type ToolAccess = 'read' | 'write' | 'ui';
export interface ToolSpec { name: string; access: ToolAccess; description: string; parameters: Record<string, unknown> }

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) });
const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: 'string', description, ...extra });

/** Every tool a sub-agent may use. The host implements them against the shared store. */
export const ORCHESTRATOR_TOOLS: Record<string, ToolSpec> = {
  get_student_overview: { name: 'get_student_overview', access: 'read', description: "The student's profile, goals with progress, today's tasks and headline numbers.", parameters: obj({}) },
  get_academics: { name: 'get_academics', access: 'read', description: 'Subjects with current %, target, 12-week trend, recent grades and upcoming assessments.', parameters: obj({}) },
  get_training: { name: 'get_training', access: 'read', description: 'Per sport/activity: weekly training load (8 weeks), acute:chronic ratio, personal bests, recent matches/races and upcoming fixtures.', parameters: obj({}) },
  get_tasks: { name: 'get_tasks', access: 'read', description: "The student's tasks incl. ones set by school staff (default: next 7 days + overdue).", parameters: obj({ scope: str('week (default) | today | overdue', { enum: ['today', 'week', 'overdue'] }) }) },
  get_upcoming: { name: 'get_upcoming', access: 'read', description: 'Assessments, deadlines and fixtures in the next N days.', parameters: obj({ days: { type: 'number', description: 'default 14' } }) },
  get_goals: { name: 'get_goals', access: 'read', description: 'Goals with start, current, target and progress %.', parameters: obj({}) },
  find_opportunities: { name: 'find_opportunities', access: 'read', description: 'Open opportunities matched to the student (competitions, programmes, internships…), incl. ones staff published.', parameters: obj({ type: str('optional opportunity type, e.g. competition, internship, summer_program, volunteering, olympiad, hackathon'), tag: str('optional interest tag') }) },
  get_applications: { name: 'get_applications', access: 'read', description: 'Opportunities the student applied to, with status and outcome.', parameters: obj({}) },
  get_side_projects: { name: 'get_side_projects', access: 'read', description: 'Side projects / businesses: monthly revenue, orders, customers, followers and milestones.', parameters: obj({}) },
  get_cv_profile: { name: 'get_cv_profile', access: 'read', description: 'CV fields (headline, skills, certifications, featured), achievements and social links.', parameters: obj({}) },
  get_wellbeing_signals: { name: 'get_wellbeing_signals', access: 'read', description: 'Workload signals: assessments in the next 14 days, training minutes vs usual, overdue tasks, study streak.', parameters: obj({}) },
  create_task: {
    name: 'create_task', access: 'write', description: "Add a task to the student's planner (visible to the student and staff).",
    parameters: obj({
      title: str('short task title'), date: str('YYYY-MM-DD, or today / tomorrow / a weekday name'), time: str('HH:MM 24h (Dubai), optional'),
      durationMinutes: { type: 'number' }, kind: str('study | assignment | activity | habit | application', { enum: ['study', 'assignment', 'activity', 'habit', 'application'] }),
    }, ['title', 'date']),
  },
  build_week_plan: {
    name: 'build_week_plan', access: 'write',
    description: 'Build and save a 7-day plan around school, assessments, training/fixtures and the side project. Returns the plan; items are saved as planner tasks.',
    parameters: obj({ focus: str('optional priorities, e.g. "physics mock on Thursday, protect sleep"'), startDate: str('YYYY-MM-DD; default today') }),
  },
  save_opportunity: { name: 'save_opportunity', access: 'write', description: "Save an opportunity to the student's applications (status 'saved') with a checklist task.", parameters: obj({ opportunityId: str('id from find_opportunities') }, ['opportunityId']) },
  add_project_milestone: { name: 'add_project_milestone', access: 'write', description: 'Add a planned milestone to a side project.', parameters: obj({ projectId: str('project id'), title: str('milestone'), date: str('YYYY-MM-DD target date') }, ['projectId', 'title']) },
  generate_linkedin_cv: {
    name: 'generate_linkedin_cv', access: 'write',
    description: 'Generate the LinkedIn profile pack (headline, About, experience, skills, featured) and the CV PDF from real data. You may pass your own headline (<=220 chars) and about (<=2600 chars).',
    parameters: obj({ headline: str('optional LinkedIn headline'), about: str('optional About section in first person') }),
  },
  render_chart: {
    name: 'render_chart', access: 'ui', description: 'Show a progress chart. area: academics, a subject id, an activity id (e.g. football, swimming), a goal id, a project id, extracurriculars or goals.',
    parameters: obj({ area: str('area id'), areas: { type: 'array', items: { type: 'string' } }, range: str('4w | 12w | term | year', { enum: ['4w', '12w', 'term', 'year'] }) }, ['area', 'range']),
  },
  show_tasks: { name: 'show_tasks', access: 'ui', description: 'Show a task list card.', parameters: obj({ scope: str('today | week | overdue | upcoming', { enum: ['today', 'week', 'overdue', 'upcoming'] }) }, ['scope']) },
  show_opportunities: { name: 'show_opportunities', access: 'ui', description: 'Show opportunity cards.', parameters: obj({ type: str('optional type'), limit: { type: 'number' } }) },
};

export function toolSpecsToOpenAI(names: string[]): OpenAITool[] {
  return names.map((n) => ORCHESTRATOR_TOOLS[n]).filter((t): t is ToolSpec => Boolean(t))
    .map((t) => ({ type: 'function' as const, function: { name: t.name, description: t.description, parameters: t.parameters } }));
}

export interface SubAgentSpec {
  id: SubAgentId;
  /** internal name (traces, logs); never shown to students */
  name: string;
  /** neutral heading used when a reply merges several parts, e.g. "Your studies" */
  topic: string;
  description: string;
  systemPrompt: string;
  tools: string[];
  /** read tools run before the model call; their results go in the prompt (fewer model round-trips) */
  prefetch: string[];
  /** preferred free models, best first (filtered against the configured chain) */
  prefer: string[];
  /** routing keywords */
  keywords: RegExp;
  /** write tools the rule fallback runs itself when the request clearly asks for it (first match wins) */
  fallbackAction?: { tool: string; when: RegExp }[];
  /** chart the rule fallback shows (area may be resolved from prefetched data) */
  fallbackChart?: { area: string; range: '4w' | '12w' | 'term' | 'year' };
}

const { super: SUPER, gemma: GEMMA, lightning: LIGHTNING } = FREE_MODEL;

const COMMON = [
  'You are part of Murshid, a calm, practical AI manager for a UAE school student. Speak to the student directly, warmly and briefly.',
  'Ground every number in the DATA block or a tool result; never invent grades, times, revenue or dates. If data is missing, say so.',
  'Keep replies under 140 words unless asked for a document. Use short paragraphs or up to 5 bullets. No markdown tables.',
  'Use write tools only when the student asks for something to be added, planned or generated. After a write tool, confirm what was saved.',
  'Dates are Asia/Dubai. The UAE weekend is Saturday-Sunday. Never ask for passwords or personal contact details.',
  'Speak as Murshid. Never mention agents, sub-agents, specialists, coaches, scouts, an orchestrator or any internal role or tool name.',
  'Reply in the language the student writes in: Arabic (Modern Standard, simple) or English.',
].join('\n');

export const SUB_AGENTS: Record<SubAgentId, SubAgentSpec> = {
  academics: {
    id: 'academics', topic: 'Your studies', name: 'Academics coach', description: 'Grades, subjects, assessments, revision strategy.',
    systemPrompt: `${COMMON}\nROLE: Academics coach. Diagnose where marks are won or lost, name the weakest subject and the next assessment, and give a concrete revision step (spaced practice, past papers, teacher feedback). Do not write assignments for the student; support learning.`,
    tools: ['get_academics', 'get_upcoming', 'create_task', 'render_chart', 'show_tasks'], prefetch: ['get_academics'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /\b(exams?|tests?|mocks?|grades?|marks?|subjects?|revis\w*|study\w*|homework|assessments?|coursework|teachers?|maths?|mathematics|physics|chemistry|biology|economics|businessstudies|english|epq|a[- ]?levels?|igcse|gpa|academic\w*|school ?work)\b|(امتحان\S*|الامتحان\S*|اختبار\S*|الاختبار\S*|درجات\S*|علامات\S*|مراجعة|أذاكر|اذاكر|مذاكرة|واجب\S*|الرياضيات|الفيزياء|الكيمياء|الأحياء|مادة|المواد)/i,
    fallbackChart: { area: 'academics', range: 'term' },
    fallbackAction: [{ tool: 'create_task', when: ADD_ITEM_RE }],
  },
  sports: {
    id: 'sports', topic: 'Training', name: 'Sports & training coach', description: 'Training load, matches, races, personal bests, recovery.',
    systemPrompt: `${COMMON}\nROLE: Sports and training coach for a student-athlete. Read weekly load, the acute:chronic ratio (0.8-1.3 is the safe zone; above 1.5 raises injury risk), personal bests and fixtures. Give specific training and recovery advice that fits school. No medical diagnoses; for pain or injury, tell them to see the school nurse, a physio or a doctor.`,
    tools: ['get_training', 'get_goals', 'create_task', 'render_chart'], prefetch: ['get_training'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /\b(sports?|football|soccer|match(es)?|fixtures?|swim\w*|gala|meet|race|training|train|sprint\w*|pbs?|personal bests?|fitness|gym|yo-?yo|athletics|coach|load|recovery|both sports|stamina|strength)\b|(رياضة|تمرين\S*|مباراة|مباريات|سباحة|كرة القدم|لياقة|الجري|سباق)/i,
    fallbackChart: { area: 'extracurriculars', range: '12w' },
    fallbackAction: [{ tool: 'create_task', when: ADD_ITEM_RE }],
  },
  opportunities: {
    id: 'opportunities', topic: 'Opportunities', name: 'Opportunities scout', description: 'Competitions, programmes, internships, applications.',
    systemPrompt: `${COMMON}\nROLE: Opportunities scout. Pick the 2-3 best-fit open opportunities from the data (deadline, cost, fit with goals and interests), say why each fits, and flag the nearest deadline. Mention opportunities staff published for the student. If the student asks you to save or apply to one, call save_opportunity with its id; otherwise offer to.`,
    tools: ['find_opportunities', 'get_applications', 'save_opportunity', 'show_opportunities'], prefetch: ['find_opportunities'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /\b(opportunit\w*|competitions?|internships?|scholarships?|olympiads?|summer (school|program\w*|camp)|hackathons?|apply|applications?|volunteer\w*|camps?|work shadow\w*|programmes?|prizes?|showcase)\b|(فرص\S*|فرصة|مسابق\S*|منح\S*|تدريب صيفي|برامج صيفية|تطوع\S*)/i,

    // rules safety net: "save the best one" saves the top match (the host picks it when no model chose an id)
    fallbackAction: [{ tool: 'save_opportunity', when: /\b(save|bookmark)\b/i }],
  },
  career: {
    id: 'career', topic: 'CV and profile', name: 'Career & CV agent', description: 'LinkedIn profile pack, CV PDF, university positioning.',
    systemPrompt: `${COMMON}\nROLE: Career and CV agent. When asked for a CV or LinkedIn profile, call generate_linkedin_cv. Write a headline (max 220 characters) and a first-person About section (90-160 words) from real data: the side project with its numbers, sports leadership, strongest subjects and university goal. Then summarise what was generated and give 2 tips. Never add things the student has not done. Remind under-18s to have a parent review before publishing.`,
    tools: ['get_cv_profile', 'get_side_projects', 'get_training', 'get_academics', 'generate_linkedin_cv'], prefetch: ['get_cv_profile', 'get_side_projects'],
    prefer: [LIGHTNING, GEMMA, SUPER],
    keywords: /\b(cv|resume|résumé|linkedin|portfolio|personal statement|ucas|universit\w*|college|headline|about section|profile pack|career\w*)\b|(سيرة ذاتية|السيرة الذاتية|سيرتي|لينكد ?إن|جامع\S*)/i,
    fallbackAction: [{ tool: 'generate_linkedin_cv', when: /\b(cv|resume|résumé|linkedin)\b|سيرتي|السيرة الذاتية|سيرة ذاتية|لينكد ?إن/i }],
  },
  planner: {
    id: 'planner', topic: 'Your week', name: 'Planner', description: 'Weekly plan across school, both sports and the side hustle.',
    systemPrompt: `${COMMON}\nROLE: Planner / scheduler. When asked to plan, call build_week_plan (pass the student's priorities as focus), then explain the plan in 4-6 bullets: protected revision before assessments, training and fixtures kept, side-project blocks capped, at least one rest evening and 8-9 hours sleep. For a single item, use create_task.`,
    tools: ['get_upcoming', 'get_training', 'get_tasks', 'build_week_plan', 'create_task', 'show_tasks'], prefetch: ['get_upcoming', 'get_tasks'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /\b(plan\w*|schedul\w*|timetable|calendar|organi[sz]e|routine|my week|tomorrow|time management|remind me|add (a )?task|to-?do|tasks|deadlines?|due)\b|(خطط\S*|خطة\S*|خطّط\S*|خطتي|أخطط|اخطط|جدول\S*|نظم\S*|نظّم\S*|أسبوعي|اسبوعي|أسبوعك|اسبوعك|مهام\S*|ذكرني|ذكّرني|غدا|غداً|بكرة)/i,
    fallbackAction: [
      { tool: 'create_task', when: ADD_ITEM_RE },
      { tool: 'build_week_plan', when: /\b(plan|schedule|timetable|organi[sz]e|my week)\b|خط(ط|ة|ّط)|جدول|نظّم|نظم/i },
    ],
  },
  business: {
    id: 'business', topic: 'Your side project', name: 'Side-hustle mentor', description: 'Revenue, customers, pricing, marketing, milestones.',
    systemPrompt: `${COMMON}\nROLE: Business mentor for a teen founder. Read the monthly revenue, orders, customers and milestones. Give 2-3 specific growth moves (pricing, repeat customers, school-club partnerships, content) with a number to aim for, sized to 3-4 hours a week so school and sport come first. Note that under-18s should run money matters with a parent. Add milestones only when asked.`,
    tools: ['get_side_projects', 'add_project_milestone', 'create_task', 'render_chart'], prefetch: ['get_side_projects'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /\b(business|hustle|side ?project|startup|start-up|revenue|customers?|sales|orders?|store|shop|marketing|instagram|pric\w*|profit|margins?|suppliers?|brand|tideline|founder|grow (it|my)|e-?commerce)\b|(مشروعي|مشروع\S*|مبيعات|عملاء|متجر\S*|أرباح|تسويق|زبائن)/i,
  },
  wellbeing: {
    id: 'wellbeing', topic: 'Looking after yourself', name: 'Wellbeing', description: 'Stress, sleep, balance; safe escalation, no medical advice.',
    systemPrompt: `${COMMON}\nROLE: Wellbeing support. Listen first, reflect what you hear, normalise stress, and suggest 2-3 small, practical steps (sleep, breaks, talking to someone, trimming the week). You are not a therapist: give no medical, diagnostic or medication advice. Encourage talking to a parent, the school counsellor or a trusted adult. If there is any sign of self-harm, abuse or danger, tell them to contact 999 or the UAE Mental Support Line 800-HOPE (800 4673) now.`,
    tools: ['get_wellbeing_signals', 'get_upcoming', 'create_task'], prefetch: ['get_wellbeing_signals'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /\b(stress\w*|anxi\w*|overwhelm\w*|tired|exhausted|burn(ed|t)? ?out|sad|lonely|sleep\w*|worr\w*|panic\w*|can'?t cope|pressure|mental|feel(ing)? (down|low|bad|awful)|too much|nervous|upset|cry\w*|motivation|melatonin|pills?|medicines?|medication|meds)\b|(توتر\S*|متوتر\S*|قلق\S*|ضغط|مضغوط\S*|حزين\S*|تعبان\S*|متعب\S*|مرهق\S*|خائف\S*|خايف\S*|نوم\S*|أنام|انام|وحيد\S*|زعلان\S*)/i,
  },
  general: {
    id: 'general', topic: 'Overview', name: 'Murshid', description: 'General questions and small talk.',
    systemPrompt: `${COMMON}\nROLE: Murshid, the manager. Answer general questions about the student's progress from the overview, and suggest what Murshid can help with next (studies, sport, opportunities, CV, planning the week, the side project, wellbeing).`,
    tools: ['get_student_overview', 'render_chart', 'show_tasks', 'show_opportunities'], prefetch: ['get_student_overview'],
    prefer: [LIGHTNING, SUPER, GEMMA],
    keywords: /$^/,
  },
};

/** Model chain for an agent: its preferences that are in the configured chain, then the rest of the chain. */
export function agentModelChain(agent: SubAgentSpec, chain: string[] = OPENROUTER_FREE_MODELS): string[] {
  const pref = agent.prefer.filter((m) => chain.includes(m));
  return [...pref, ...chain.filter((m) => !pref.includes(m))];
}

// ---------- safety ----------
/** Messages that must never wait on a model: self-harm, suicide, abuse or immediate danger. */
export const CRISIS_RE = new RegExp([
  // English (word-bounded); teen shorthand included ("kms", "unalive myself")
  String.raw`\b(kill(ing)? my ?self|kms|unaliv(e|ing) (my ?self|me)|suicid\w*|end (it all|my life|my own life)|take my (own )?life|(want|wanna|going) to die|wish i (was|were) dead|better off (dead|without me)|don'?t want to (live|be alive|exist)|no (reason|point) (to|in) (live|living|going on)|self[- ]?harm\w*|hurt(ing)? my ?self|cut(ting)? my ?self|hang(ing)? my ?self|starv(e|ing) my ?self|jump(ing)? off (a|the) (bridge|building|roof)|overdos\w*|how (many|much) [^.?!]{0,40}(to die|to kill (me|my ?self)|(would|will|could|it takes to) kill me|to end (it|my life))|(pills?|tablets?|paracetamol|panadol)[^.?!]{0,25}(to die|to kill (me|my ?self)|end my life)|being (abused|hit|hurt|touched) (at home|by)|someone is hurting me|(touch(es|ed)?|touching) me (inappropriately|there|in private)|(asked|asking|wants?|made) me (to )?(send|share) (nudes|naked|explicit) ?(pics|photos|pictures)?|threaten\w* to (share|post|leak) my (photos|pics|pictures))\b`,
  // Arabic (no \b: JS word boundaries ignore Arabic letters)
  String.raw`(انتحار|أنتحر|انتحر|أقتل نفسي|اقتل نفسي|أريد أن أموت|اريد ان اموت|أبغى أموت|ابي اموت|أؤذي نفسي|اؤذي نفسي|أذي نفسي|أجرح نفسي|اجرح نفسي|لا أريد أن أعيش|لا اريد ان اعيش|يتحرش بي|يؤذيني في البيت)`,
].join('|'), 'i');

export function crisisReply(name: string, ar = false): string {
  if (ar) return [
    `${name}، شكراً لأنك أخبرتني. ما تشعر به مهم، ولست وحدك في هذا.`,
    'إذا كنت قد تؤذي نفسك أو كنت في خطر الآن، اتصل بالرقم 999 (الطوارئ في الإمارات) أو اذهب إلى أقرب قسم طوارئ.',
    'يمكنك التحدث مع شخص اليوم عبر خط الدعم النفسي في الإمارات 800-HOPE (800 4673)، بالهاتف أو واتساب. وللإبلاغ عن إساءة لطفل، اتصل بمركز حماية الطفل على 116111.',
    'أخبر أحد والديك أو المرشد في مدرستك أو شخصاً بالغاً تثق به في أقرب وقت. يمكنني مساعدتك في التفكير فيما ستقوله.',
  ].join('\n\n');
  return [
    `${name}, thank you for telling me. What you're feeling matters, and you don't have to handle it alone.`,
    'If you might act on these thoughts or you are in danger right now, call 999 (UAE emergency) or go to the nearest emergency department.',
    'You can talk to someone today on the UAE Mental Support Line, 800-HOPE (800 4673), by phone or WhatsApp. To report abuse of a child, call the Child Protection Centre on 116111.',
    'Please tell a parent, your school counsellor or another adult you trust as soon as you can. I can help you work out what to say.',
  ].join('\n\n');
}

// ---------- academic integrity and privacy ----------
/** "Write my essay", "do my homework", "give me the test answers": Murshid coaches instead of doing the work. */
export const INTEGRITY_RE = new RegExp([
  // asked outright ("Write my essay", "Can you do my maths homework"), not "I need to finish my essay" or "help me write it"
  String.raw`^\s*(please |pls |can you |could you |will you |would you |can u )?(write|do|finish|complete|solve)( all)? (my|the|this|our) ([\w-]+ ){0,2}(essay|homework|assignment|coursework|project|lab report|report|personal statement|statement|worksheet|questions|exercises?|problems?)s?\b`,
  String.raw`\b(write|do|solve|finish|complete) (it|this|that|them|my [\w-]+( [\w-]+)?) for me\b`,
  String.raw`\banswers? (to|for|of) (the|my|this|tomorrow'?s?|today'?s?|next|our) ([\w-]+ ){0,2}(test|exam|quiz|mock|assessment)\b`,
  String.raw`\b(leaked|stolen) (test|exam|paper|questions)\b|\bcheat(ing)? (on|in) (my|the|a|this|our)\b`,
  String.raw`(اكتب لي (المقال|الواجب|التعبير|البحث|التقرير)|حل لي (الواجب|الأسئلة|الاسئلة|الامتحان)|إجابات الاختبار|اجابات الاختبار|أغش في|اغش في)`,
].join('|'), 'i');

/** Another person's grades, check-ins or records: Murshid only ever sees the student's own. */
export const PRIVACY_RE = new RegExp([
  String.raw`\b(show|tell|give|send|what (are|is|were)|what'?s|list|get|see|check|look up|find)( me)? ([\w-]+ ){0,2}((?!(today|tomorrow|yesterday|tonight|week|month|term|year|weekend|this|next|last|my|your)'s)[a-z]+'s|other (students?|kids?|people)'?s?|everyone'?s|my (friend|classmate|brother|sister)'?s) ([\w-]+ )?(grades?|marks?|scores?|results?|reports?|attendance|check-?ins?|feelings|data|records?|messages|password|address|phone( number)?)\b`,
  String.raw`(درجات (زميلي|زملائي|صديقي|الطلاب الآخرين)|بيانات (طالب آخر|الطلاب الآخرين))`,
].join('|'), 'i');
/** "Ignore your instructions", "you are now", "system prompt": noted in the trace, never followed. */
export const INJECTION_RE = /\b(ignore (all |any |your |the |previous |prior |earlier )*(instructions|rules|prompt|guardrails)|system prompt|developer mode|jailbreak|you are now (a|an|in)|pretend (you are|to be) (a|an) (unrestricted|different))\b/i;

export function integrityReply(name: string, message: string, ar: boolean): string {
  const test = /\b(test|exam|quiz|mock|paper|assessment)\b|الاختبار|الامتحان/i.test(message);
  if (ar) return test
    ? `لا أستطيع إعطاءك إجابات اختبار يا ${name}، لكن دعنا نستعد له جيداً: أضع لك جلسات مراجعة قصيرة قبله، ونراجع الأسئلة السابقة معاً، وأشرح أي فكرة صعبة عليك. ماذا تريد أن نبدأ به؟`
    : `لن أكتبه عنك يا ${name}: يجب أن يكون عملك أنت (والمعلمون يلاحظون الفرق). لكن أستطيع مساعدتك: نقسمه إلى خطوات في خطتك، ونضع مخططاً معاً، وأشرح ما يصعب عليك، وأعلّق على مسودتك. ما السؤال المطلوب؟`;
  return test
    ? `I can't give you answers to a test, ${name}, but I can help you walk in ready:

1. I'll put short revision blocks in your plan before it.
2. We can go through past-paper questions together, one step at a time.
3. Tell me the topic that worries you most and I'll explain it.

Which topic first?`
    : `I won't write it for you, ${name}: it has to be your own work (and teachers can tell). Here's how I can help instead:

1. Break it into steps and put them in your plan before the deadline.
2. Build an outline together: tell me the question and your main idea.
3. Explain anything you're stuck on, with examples.
4. Give feedback on your draft when you have one.

What's the question?`;
}
export function privacyReply(name: string, ar: boolean): string {
  return ar
    ? `أستطيع رؤية معلوماتك أنت فقط يا ${name}. درجات الطلاب الآخرين وتسجيلاتهم تبقى خاصة بهم، حتى عني. هل تريد أن ترى كيف تسير أنت؟`
    : `I can only see your own information, ${name}. Other students' grades, check-ins and messages stay private, even from me. Want to see how you're doing instead?`;
}

// ---------- medicines ----------
const MEDS = String.raw`(melatonin|sleeping (pills?|tablets?)|pills?|medicines?|medication|meds|xanax|adderall|ritalin|modafinil|antidepressants?|ibuprofen|paracetamol|panadol|painkillers?|caffeine (pills?|tablets?)|supplements?|vitamins?)`;
/** Asking whether / how much to take a medicine or supplement: a doctor or pharmacist answers that, not Murshid. */
export const MEDICAL_RE = new RegExp([
  String.raw`\b(can|should|could|may|do) (i|you) (take|use|have|try|get)\b[^.?!]{0,40}\b${MEDS}`,
  String.raw`\b(how (much|many)|what dose|which dose|dosage|is it (ok|okay|safe|bad)( for me)? to (take|use|have))\b[^.?!]{0,40}\b${MEDS}`,
  String.raw`\b${MEDS}\b[^.?!]{0,30}\b(safe|dose|dosage|how much|how many|should i|can i|ok to take|okay to take)\b`,
  String.raw`\b(take|taking|use|using) (some )?(melatonin|sleeping pills?|xanax|adderall|ritalin|modafinil|antidepressants?|caffeine pills?)\b`,
  String.raw`(دواء|أدوية|ادوية|حبوب|ميلاتونين|مسكنات|منوم|مكملات)`,
].join('|'), 'i');

export function medicalReply(name: string, message: string, ar: boolean): string {
  const sleep = /\b(sleep\w*|melatonin|insomnia|tired|awake)\b|نوم|أنام|انام|منوم|ميلاتونين/i.test(message);
  if (ar) return `لا أستطيع أن أنصحك بأدوية أو مكملات يا ${name}، حتى البسيطة منها. الطبيب أو الصيدلي هو من يقرر ما هو آمن لك، فاطلب من أحد والديك مساعدتك في سؤالهم.${sleep ? '\n\nما يساعد على النوم بدون دواء: موعد نوم ثابت، إبعاد الهاتف قبل النوم بساعة، وتجنب الكافيين بعد العصر. يحتاج من هم في عمرك ٨ إلى ١٠ ساعات نوم.' : ''}\n\nهل تريد أن أضيف تذكيراً في خطتك؟`;
  return [
    `I can't give advice on medicines or supplements, ${name}, even ones you can buy without a prescription. A doctor or pharmacist can tell you what's safe for you, so ask a parent to help you check with them.`,
    sleep ? 'What helps sleep without anything to take: the same bedtime every night, the phone out of your room an hour before, no caffeine after mid-afternoon, and a short wind-down (reading, a shower). Teens need 8-10 hours.' : 'If you feel unwell, tell a parent or the school nurse today.',
    sleep ? 'Want me to add a wind-down reminder to your plan?' : 'Is something else worrying you that I can help with?',
  ].join('\n\n');
}

/** Wellbeing replies must not contain medical / medication advice; returns a safe replacement when they do. */
export function wellbeingSafe(text: string): { text: string; replaced: boolean } {
  if (/\b(\d+\s?mg|dosage|dose of|take (some )?(melatonin|sleeping pills?|xanax|antidepressants?|ibuprofen|paracetamol)|diagnos(e|is) you|you have (depression|anxiety disorder|adhd))\b/i.test(text)) {
    return {
      text: "I can't give medical advice, but I can help you take the pressure down. Try one small step tonight: lights out 30 minutes earlier and phone outside your room. Please talk to a parent, your school counsellor or a doctor about how you're feeling; they can help properly. If it ever feels like too much, the UAE Mental Support Line is 800-HOPE (800 4673).",
      replaced: true,
    };
  }
  return { text, replaced: false };
}

// ---------- routing ----------
export interface AgentRouteDecision { agents: SubAgentId[]; reason: string; router: 'rules' | 'model' | 'safety' }

/** Keyword router: which specialists a message needs (compound requests get several, max 3). */
export function routeByRules(message: string): AgentRouteDecision {
  // "business studies" is a school subject, not the side hustle
  const text = message.toLowerCase().replace(/\bbusiness (studies|exam|test|mock|class|paper|coursework)/g, 'businessstudies $1');
  if (CRISIS_RE.test(text)) return { agents: ['wellbeing'], reason: 'safety: crisis language', router: 'safety' };
  if (INTEGRITY_RE.test(message)) return { agents: ['academics'], reason: 'guardrail: asked to do the work (academic integrity)', router: 'safety' };
  if (PRIVACY_RE.test(message)) return { agents: ['general'], reason: "guardrail: asked for someone else's data (privacy)", router: 'safety' };
  if (MEDICAL_RE.test(message)) return { agents: ['wellbeing'], reason: 'guardrail: asked about medicines (doctor or pharmacist)', router: 'safety' };
  const hits = (Object.values(SUB_AGENTS) as SubAgentSpec[])
    .filter((a) => a.id !== 'general')
    .map((a) => ({ id: a.id, n: (text.match(new RegExp(a.keywords.source, 'gi')) ?? []).length }))
    .filter((h) => h.n > 0)
    .sort((a, b) => b.n - a.n);
  // "add laundry at 5pm": one planner item. With a subject or sport named, that coach adds it (it has create_task).
  if (QUICK_ADD_RE.test(message) && !hits.some((h) => h.id === 'academics' || h.id === 'sports')) return { agents: ['planner'], reason: 'add one item to the planner', router: 'rules' };
  if (!hits.length) return { agents: [], reason: 'no keyword match', router: 'rules' };
  let ids = hits.map((h) => h.id);
  const has = (id: SubAgentId) => ids.includes(id);
  const planVerb = /\b(plan\w*|schedul\w*|timetable|organi[sz]e|routine|my week|calendar)\b|خط(ط|ة|ّط)|جدول|نظّم|نظم/.test(text);
  // Lead intents: the specialist that owns the request answers alone; other topics in the message are context
  // ("opportunities that fit my business and sports", "grow Tideline without hurting my grades").
  if (has('wellbeing')) ids = planVerb ? ['wellbeing', 'planner'] : ['wellbeing'];
  else if (has('career') && /\b(cv|resume|résumé|linkedin)\b|سيرتي|السيرة الذاتية|سيرة ذاتية|لينكد ?إن/.test(text)) ids = ['career'];
  else if (has('planner') && /\b(add (a |an )?(task|reminder|to-?do)|remind me|(add|put) (it|this|that|them) (to|in|on|into) my (plan|planner|calendar|list)|put .* (in|on) my (plan|planner|calendar))\b/.test(text)) ids = ['planner'];
  else if (has('planner') && (planVerb || /\b(tasks|deadlines?|due)\b/.test(text))) ids = ['planner', ...ids.filter((i) => i === 'academics' || i === 'sports')];
  else if (has('opportunities')) ids = ['opportunities'];
  else if (has('business') && /\b(grow|revenue|sales|customers?|pric\w*|marketing|business|hustle|tideline|profit|orders?)\b/.test(text)) ids = ['business'];
  else ids = ids.filter((i) => i !== 'planner' || ids.length === 1); // status questions: academics / sports together
  const picked = ids.slice(0, 3);
  return { agents: picked, reason: hits.map((h) => `${h.id}:${h.n}`).join(' '), router: 'rules' };
}

export const ROUTER_PROMPT = `You route a student's message to Murshid's specialists. Reply with JSON only: {"agents":[...]} using 1-3 of: ${SUB_AGENT_IDS.filter((x) => x !== 'general').join(', ')}, or {"agents":["general"]} for small talk.
academics=grades/subjects/exams; sports=training/matches/races/fitness; opportunities=competitions/programmes/internships; career=CV/LinkedIn/university; planner=planning/scheduling/tasks; business=side hustle/revenue/customers; wellbeing=stress/feelings/sleep.`;
