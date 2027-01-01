import { useEffect, useRef, useState } from 'react';
import { gst } from '@murshid/core/compass';
import { studentSafety } from '@/lib/student-safety';
import { Sheet } from '../../Sheets';
import { Mascot } from '../Mascot';
import { ClayIcon } from '../icons';
import { ClayButton } from '../controls';
import { Composer } from '../composer';
import { Activity } from '../activity/Activity';
import { Moon, Sun, RotateCcw } from '../glyphs';
import type { WelcomeProps } from '../welcome/WelcomeBar';
import { prepare, dateText, type CalendarData, type Draft, type Entry } from './plan';
import { account, fault, type Reply } from './api';
import { Calendar, Editor, EventLine, Review, Summary } from './PlannerViews';
import './personal.css';

type Turn = {
  question: string;
  answer: string;
  model?: string;
  chart?: boolean;
  blocked?: boolean;
  receipt?: { entries: Entry[]; removed: boolean; revision: number; undone?: boolean };
};
type Page = 'calendar' | 'editor' | 'account' | 'guide';
type Props = WelcomeProps & {
  initial: CalendarData;
  expire: (e: unknown) => void;
  logout: () => void;
  logoutPending: boolean;
};

export function Personal({
  initial,
  ar,
  variant,
  light,
  l,
  lang,
  toggle,
  home,
  expire,
  logout,
  logoutPending,
}: Props) {
  const [plan, update] = useState(initial);
  const [input, type] = useState(''),
    inputRef = useRef<HTMLTextAreaElement>(null);
  const [turns, record] = useState<Turn[]>([]);
  const [pending, wait] = useState('');
  const [draft, propose] = useState<Draft>();
  const [panel, open] = useState<Page>();
  const [editing, edit] = useState<Entry>();
  const [saving, saveState] = useState(false);
  const [undo, remember] = useState<Entry[]>();
  const [notice, say] = useState(''),
    [problem, report] = useState('');
  const [session, restart] = useState(0);
  const request = useRef<AbortController | undefined>(undefined);
  const pane = useRef<HTMLDivElement>(null);
  const [today, day] = useState(() => gst(new Date()).day);
  const fresh = !turns.length && !pending;
  const busy = !!pending || saving || logoutPending;
  useEffect(() => {
    const timer = setInterval(() => day(gst(new Date()).day), 30000);
    return () => {
      clearInterval(timer);
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    const body = pane.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [pending, turns, draft, notice, problem]);
  function compose(s = '') {
    type(s);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  }
  function stop() {
    if (!pending) return;
    request.current?.abort();
    wait('');
    if (!input) compose(pending);
  }
  function clear() {
    if (saving) return;
    request.current?.abort();
    restart((i) => i + 1);
    wait('');
    record([]);
    propose(undefined);
    say('');
    report('');
    remember(undefined);
    compose();
  }
  function onError(e: unknown) {
    const error = e instanceof Error ? e.message : 'unavailable';
    if (['signed_out', 'changed'].includes(error)) return expire(e);
    if (error === 'stale') {
      propose(undefined);
      remember(undefined);
    }
    report(fault(e, l));
  }
  async function send(question: string) {
    if (!question.trim() || busy) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    const previous = turns.at(-1);
    wait(question);
    type('');
    say('');
    report('');
    propose(undefined);
    try {
      const safe = studentSafety(question, ar);
      const reply: Reply = safe
        ? { source: 'safety', text: safe.text }
        : await account(
            {
              action: 'ask',
              ar,
              handle: plan.handle,
              revision: plan.revision,
              message: question,
              ...(previous && !previous.blocked && { previous: previous.question }),
            },
            ctrl.signal,
          );
      if (ctrl.signal.aborted) return;
      const item: Turn = {
        question,
        answer: reply.text,
        model: reply.model,
        blocked: reply.source === 'safety',
      };
      if (reply.source === 'model' && reply.proposal) {
        const result = prepare(plan, reply.proposal, l);
        if ('problem' in result) item.answer = result.problem;
        else if ('chart' in result) item.chart = true;
        else propose(result.draft);
      }
      record((all) => [...all, item].slice(-36));
    } catch (e) {
      if (!ctrl.signal.aborted) {
        onError(e);
        type((s) => s || question);
      }
    } finally {
      if (!ctrl.signal.aborted) wait('');
    }
  }
  async function save(next: Entry[], reverse = false) {
    if (busy) return;
    saveState(true);
    report('');
    say('');
    const ctrl = new AbortController();
    request.current = ctrl;
    try {
      const saved = await account(
        { action: 'save', handle: plan.handle, revision: plan.revision, events: next },
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      if (reverse)
        record((all) =>
          all.map((turn) =>
            turn.receipt?.revision === plan.revision
              ? { ...turn, receipt: { ...turn.receipt, undone: true } }
              : turn,
          ),
        );
      else if (next === draft?.next)
        record((all) =>
          all.map((turn, i) =>
            i === all.length - 1
              ? {
                  ...turn,
                  receipt: {
                    entries: draft.rows,
                    removed: draft.kind === 'remove',
                    revision: saved.revision,
                  },
                }
              : turn,
          ),
        );
      update(saved);
      propose(undefined);
      remember(reverse ? undefined : plan.events);
      open(undefined);
      edit(undefined);
      say(
        reverse ? l('Change undone.', 'تراجعت عن التغيير.') : l('Calendar updated.', 'تم تحديث التقويم.'),
      );
    } catch (e) {
      if (!ctrl.signal.aborted) onError(e);
    } finally {
      if (!ctrl.signal.aborted) saveState(false);
    }
  }
  const showEditor = (entry?: Entry) => {
    edit(entry);
    open('editor');
  };
  const dialogs: Record<Page, string> = {
    account: l('My account', 'حسابي'),
    calendar: l('My calendar', 'تقويمي'),
    editor: editing ? l('Edit event', 'تعديل الموعد') : l('Add an event', 'إضافة موعد'),
    guide: l('How your planner works', 'كيف يعمل مخططك'),
  };
  const ideas = [
    [
      'study',
      l('Find study time', 'ابحث عن وقت للدراسة'),
      l(
        'Find 45 minutes for revision tomorrow after 4 pm.',
        'أوجد لي ٤٥ دقيقة للمراجعة غدًا بعد الرابعة مساءً.',
      ),
    ],
    [
      'calendar',
      l('Plan an event', 'أضف موعدًا'),
      l(
        'Add a study group tomorrow from 5 to 6 pm.',
        'أضف مجموعة دراسة غدًا من الخامسة إلى السادسة مساءً.',
      ),
    ],
    [
      'insights',
      l('Chart my week', 'اعرض مخطط أسبوعي'),
      l('Chart my next seven days.', 'اعرض رسمًا بيانيًا للأيام السبعة المقبلة.'),
    ],
  ] as const;
  const errors = problem && (
    <p className="account-warning" role="alert">
      {problem}
    </p>
  );
  const theme = light ? l('Dark mode', 'الوضع الداكن') : l('Light mode', 'الوضع الفاتح');
  const mascot = (
    <Mascot
      size={fresh ? 74 : 52}
      mood={pending ? 'checking' : saving ? 'reading' : notice ? 'saved' : 'idle'}
      variant={variant}
    />
  );
  return (
    <main className="clay-app my-planner" dir={ar ? 'rtl' : 'ltr'} data-theme={light ? 'light' : 'dark'}>
      <header className="my-header">
        <button className="my-brand" onClick={home} aria-label={l('Murshid home', 'العودة إلى مرشد')}>
          <ClayIcon name="chat" size={34} />
          {l('Murshid', 'مرشد')}
        </button>
        <span className="my-date">
          {dateText(today, ar)} · {l('Dubai', 'دبي')}
        </span>
        <div className="my-actions">
          <button
            onClick={clear}
            disabled={saving}
            title={l('New chat', 'محادثة جديدة')}
            aria-label={l('New chat', 'محادثة جديدة')}
          >
            <ClayIcon name="create" size={28} />
            <span>{l('New chat', 'محادثة جديدة')}</span>
          </button>
          <button onClick={() => open('calendar')} aria-label={dialogs.calendar} title={dialogs.calendar}>
            <ClayIcon name="calendar" size={28} />
            <span>{l('Calendar', 'التقويم')}</span>
          </button>
          <button onClick={lang} lang={ar ? 'en' : 'ar'}>
            {ar ? 'EN' : 'ع'}
          </button>
          <button onClick={toggle} aria-label={theme} title={theme}>
            {light ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          <button onClick={() => open('account')} aria-label={dialogs.account} title={'@' + plan.handle}>
            <ClayIcon name="profile" size={32} />
            <span dir="ltr">{plan.handle}</span>
          </button>
        </div>
      </header>
      <div className="my-main" data-fresh={fresh}>
        {!fresh && (
          <>
            <div className="my-station">
              {mascot}
              <strong>{l('Murshid', 'مرشد')}</strong>
              <span>{pending ? l('Thinking…', 'أفكّر…') : l('Personal planner', 'المخطط الشخصي')}</span>
            </div>
            <div className="my-thread" ref={pane}>
              {turns.map(({ question, answer, model, chart, receipt }, i) => (
                <div className="my-turn" key={i}>
                  <p dir="auto" className="my-query">
                    {question}
                  </p>
                  <p dir="auto">{answer}</p>
                  {chart && <Summary events={plan.events} ar={ar} l={l} day={today} />}
                  {receipt && (
                    <div className="my-receipt">
                      <small>
                        {receipt.undone
                          ? l('Change undone', 'تراجعت عن التغيير')
                          : receipt.removed
                            ? l('Removed from calendar', 'تمت الإزالة من التقويم')
                            : l('Saved to calendar', 'تم الحفظ في التقويم')}
                      </small>
                      {receipt.entries.map((entry) => (
                        <EventLine key={entry.id} entry={entry} ar={ar} />
                      ))}
                    </div>
                  )}
                  {model && (
                    <span className="my-model">{model === 'gpt-6-luna' ? 'GPT-6 Luna' : model}</span>
                  )}
                </div>
              ))}
              {pending && (
                <div className="my-turn">
                  <p className="my-query" dir="auto">
                    {pending}
                  </p>
                  <Activity
                    steps={[l('Checked your saved schedule', 'راجعت جدولك المحفوظ')]}
                    label={l('Waiting for Murshid…', 'بانتظار رد مرشد…')}
                    ar={ar}
                    online
                    onStop={stop}
                  />
                </div>
              )}
              {draft && draft.revision === plan.revision && (
                <Review
                  ar={ar}
                  l={l}
                  draft={draft}
                  applying={saving}
                  commit={() => save(draft.next)}
                  cancel={() => {
                    propose(undefined);
                    say(l('Dismissed. Your calendar is unchanged.', 'ألغيت الاقتراح. لم يتغيّر تقويمك.'));
                    remember(undefined);
                  }}
                />
              )}
            </div>
          </>
        )}
        <div className="my-dock">
          {fresh && (
            <div className="say-hello">
              <div className="face-stand">{mascot}</div>
              <h1>{l('What are we planning today?', 'ماذا نخطط اليوم؟')}</h1>
            </div>
          )}
          {!panel && errors}
          {notice && (
            <div className="my-notice" role="status">
              {notice}
              {undo && (
                <button disabled={busy} onClick={() => save(undo, true)}>
                  <RotateCcw size={15} />
                  {l('Undo', 'تراجع')}
                </button>
              )}
              <button onClick={() => open('calendar')}>{l('View calendar', 'عرض التقويم')}</button>
            </div>
          )}
          <div inert={saving || logoutPending}>
            <Composer
              key={session}
              personal
              active={!panel}
              ar={ar}
              l={l}
              role="student"
              value={input}
              inputRef={inputRef}
              onChange={type}
              onSend={send}
              onStop={stop}
              pending={!!pending}
              onTools={() => showEditor()}
              online
              onGuide={() => open('guide')}
            />
          </div>
          {fresh && (
            <div className="suggestion-set">
              {ideas.map(([icon, label, copy]) => (
                <button key={icon} disabled={busy} onClick={() => compose(copy)}>
                  <ClayIcon name={icon} size={26} />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {panel && (
        <Sheet
          title={dialogs[panel]}
          ar={ar}
          close={() => {
            if (!saving && !logoutPending) open(undefined);
          }}
          back={
            panel === 'editor'
              ? () => {
                  if (!saving) open('calendar');
                }
              : undefined
          }
        >
          {panel === 'editor' && (
            <Editor
              key={editing?.id ?? 'new'}
              ar={ar}
              l={l}
              plan={plan}
              saving={busy}
              editing={editing}
              submit={save}
            />
          )}
          {panel === 'calendar' && (
            <>
              <Summary events={plan.events} ar={ar} l={l} day={today} />
              <Calendar events={plan.events} ar={ar} l={l} disabled={busy} choose={showEditor} />
            </>
          )}
          {panel === 'account' && (
            <div className="my-settings">
              <ClayIcon name="profile" size={54} />
              <strong dir="ltr">@{plan.handle}</strong>
              <p>
                {l(
                  'Your approved events are saved to this account. Chat starts fresh every visit. Your account is separate from the fictional school demo.',
                  'تُحفظ المواعيد التي توافق عليها في حسابك. تبدأ محادثة جديدة في كل زيارة. حسابك منفصل عن تجربة المدرسة الافتراضية.',
                )}
              </p>
              <button onClick={() => open('guide')}>
                {l('How your data is used', 'كيف تُستخدم بياناتك')}
              </button>
              <ClayButton
                disabled={saving || logoutPending}
                tone="secondary"
                onClick={() => {
                  stop();
                  logout();
                }}
              >
                {logoutPending ? l('Logging out…', 'جارٍ تسجيل الخروج…') : l('Log out', 'تسجيل الخروج')}
              </ClayButton>
            </div>
          )}
          {panel === 'guide' && (
            <div className="my-settings">
              <p>
                {l(
                  'Ask in English or Arabic. Include a title, day and time, or give me a day and the minutes you want to study. I check your calendar in Dubai time. You review every change.',
                  'اسأل بالعربية أو الإنجليزية. اذكر العنوان واليوم والوقت، أو حدّد يومًا ومدة دراستك. أراجع تقويمك بتوقيت دبي وأنت توافق على كل تغيير.',
                )}
              </p>
              <p>
                {l(
                  'Approved events sync to this account. There is no connection to a school, Teams or a device calendar. Your chat clears on reload.',
                  'تتزامن المواعيد المعتمدة مع حسابك. لا يوجد اتصال بالمدرسة أو تيمز أو تقويم جهازك. تُمسح المحادثة عند تحديث الصفحة.',
                )}
              </p>
              <p>
                {l(
                  'OpenAI may receive your message, the previous question and occupied time ranges for the coming week. Saved calendar titles and your username are excluded unless you type them. Avoid private details.',
                  'قد تستقبل OpenAI رسالتك وسؤالك السابق وفترات الانشغال للأسبوع المقبل. لا تُرسل عناوين مواعيدك أو اسم المستخدم إلا إذا كتبتها. تجنّب التفاصيل الخاصة.',
                )}
              </p>
              <p>
                {l(
                  'Tap the microphone, then ✓ to send up to 20 seconds of audio to OpenAI. Edit the text before sending it.',
                  'اضغط الميكروفون ثم ✓ لإرسال ما يصل إلى ٢٠ ثانية من الصوت إلى OpenAI. عدّل النص قبل إرساله.',
                )}
              </p>
            </div>
          )}
          {errors}
        </Sheet>
      )}
    </main>
  );
}
