import AgentHome, { type AgentOptions } from '../agent/AgentHome';
import { createPortal } from 'react-dom';
import { PlanPreview, type ReviewStatus } from './PlanPreview';
import { planningContext, type Proposal } from './proposals';
import { Clay } from '@murshid/design/learning';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, X, LockKeyhole } from 'lucide-react';
import { plusDay, inferTopics, type PlanAction } from '@murshid/core/compass';
import { requestAI, isStartHelp, type Turn } from '@/lib/manager-ai';
import { studentSafety, unsafeResponse } from '../../lib/student-safety';
import VoiceTyping from './VoiceTyping';
import { modelReply, localRequest, startingStep, type Suggestion } from './student-intent';
import { answerFromPlan } from './day';
import { Glyph, useDesk, stamp } from './workspace-kit';
import { output } from './StudentBoard';
import { dueText, skill, titleOf } from './discovery';
type Line = Suggestion & { status?: ReviewStatus; mine?: boolean; pick?: string; cloud?: boolean };
export default function ManagerChat({
  hide,
  minimize,
  expanded,
  dock,
  agent,
}: {
  agent?: AgentOptions;
  hide: () => void;
  minimize: () => void;
  expanded: boolean;
  dock: HTMLDivElement | null;
}) {
  const {
    view: v,
    l,
    ar,
    ask,
    scope,
    effort,
    open,
    go,
    feed,
    latestChange,
    focus,
    prepareRoutine,
  } = useDesk();
  const [msg, type] = useState(''),
    [lines, add] = useState<Line[]>([]),
    [code, setCode] = useState(''),
    [entry, setEntry] = useState(''),
    [unlocking, showUnlock] = useState(false),
    [failure, fail] = useState(''),
    [voice, setVoice] = useState(false),
    [busy, wait] = useState(false);
  const history = useRef<Turn[]>([]);
  const draft = useRef<PlanAction | undefined>(undefined);
  const previousProposal = lines.reduce((n, x, i) => (x.proposal || x.choices || x.routine ? i : n), -1);
  useEffect(() => {
    history.current = [];
  }, [scope.course, scope.target]);
  useEffect(() => {
    setVoice(false);
  }, [expanded]);
  const input = useRef<HTMLTextAreaElement>(null);
  const remote = !!code;
  const pending = busy || voice;
  const errors: Record<string, string> = {
    locked: l('That test code didn’t work. Try again.', 'رمز الاختبار غير صحيح. حاول مرة أخرى.'),
    daily_limit: l(
      'Daily test limit reached. Try again after midnight UTC.',
      'بلغت حد الاختبار اليومي. حاول بعد منتصف الليل بتوقيت UTC.',
    ),
    mic: l(
      'Microphone unavailable. Check permission or choose an audio file.',
      'تحقق من إذن الميكروفون أو اختر ملفاً صوتياً.',
    ),
    size: l('Choose a clip up to 45 seconds and 8 MB.', 'اختر مقطعاً حتى ٤٥ ثانية و٨ ميغابايت.'),
    empty: l('No clear response. Try again.', 'لم يصل رد واضح. حاول مرة أخرى.'),
    long: l('That transcript is too long. Try a shorter clip.', 'النص طويل جداً. جرّب مقطعاً أقصر.'),
  };
  function lock() {
    setCode('');
    setEntry('');
    showUnlock(false);
    fail('');
    draft.current = undefined;
    add([]);
    history.current = [];
  }
  async function unlock() {
    if (pending || !entry.trim()) return;
    wait(true);
    fail('');
    try {
      const value = entry.trim();
      if (!/^[A-Za-z0-9_-]{22,64}$/.test(value)) throw Error('locked');
      if (!(await requestAI(value, { check: true })).unlocked) throw Error('locked');
      setCode(value);
      setEntry('');
      showUnlock(false);
      requestAnimationFrame(() => input.current?.focus());
    } catch (e) {
      fail(e instanceof Error ? e.message : 'unavailable');
    } finally {
      wait(false);
    }
  }
  const log = useRef<HTMLDivElement>(null);
  const student = v.role === 'student';
  const prompt = l('What’s next?', 'ما التالي؟');
  const example =
    student && v.jobs.length
      ? l('What can wait?', 'ما الذي يمكن تأجيله؟')
      : l('Dinner tomorrow from 4 to 6 pm', 'عشاء غدا من 4 إلى 6 مساء');
  const suggestions = student
    ? [
        prompt,
        example,
        l('Daily recap', 'ملخص اليوم'),
        l('Find opportunities', 'اكتشف الفرص'),
        l('Save my PDF', 'احفظ PDF'),
      ]
    : [l('Who needs support?', 'من يحتاج للدعم؟'), l('Compare deadlines', 'قارن المواعيد')];
  const choosing = !!lines.at(-1)?.choices;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines.length, expanded, busy, unlocking, choosing]);
  function updateLine(index: number, change: Partial<Line>) {
    add((old) => old.map((line, i) => (i === index ? { ...line, ...change } : line)));
  }
  function reply(text: string, proposal?: Proposal) {
    add((old) => [...old, { text, proposal }]);
  }
  function safeReply(text: string) {
    // Remove stale approval buttons and prevent a sensitive turn from entering cloud history.
    draft.current = undefined;
    history.current = [];
    add([{ text }]);
  }
  async function run(text: string) {
    if (!text.trim() || pending || unlocking) return;
    if (!expanded) ask();
    fail('');
    type('');
    const blocked = studentSafety(text, ar);
    if (blocked) return safeReply(blocked.text);
    wait(true);
    add((old) => [...old, { text, mine: true }]);
    try {
      const find =
        /\b(?:opportunit(?:y|ies)|competitions?|tournaments?|hackathons?|mun|model un|tryouts?)\b|فرص|مسابق|بطول|هاكاثون|نموذج الأمم/i.test(
          text,
        );
      const interests = inferTopics(text);
      const asking =
        /\b(?:find|look for|show|search|recommend|join|sign me up|register|apply|suggest|any|build my cv)\b|ابحث|اعرض|أرني|سجّل|سجلني|اقترح|ترشيح/i.test(
          text,
        );
      if (
        v.role !== 'student' &&
        (find || (/event|فعالية/i.test(text) && /create|publish|أضف|انشر/i.test(text)))
      ) {
        add((old) => [
          ...old,
          {
            text: l(
              'Choose an audience and entry method in Explore. Only confirmed school signups appear on your list.',
              'اختر الفئة وطريقة التسجيل في «استكشف». تظهر فقط تسجيلات المدرسة المؤكدة.',
            ),
            pick: 'explore',
          },
        ]);
        return;
      }
      if (v.role === 'student') {
        if (!remote && isStartHelp(text)) return reply(startingStep(text));
        const decision = localRequest(v, text, ar, draft.current, latestChange, focus.forecast);
        if (focus.activeId && decision?.proposal?.kind === 'log' && decision.proposal.id === focus.activeId) {
          return reply(
            l(
              'Pause the current timer to review and save your minutes once.',
              'أوقف المؤقت مؤقتًا لمراجعة الدقائق وحفظها مرة واحدة.',
            ),
          );
        }
        if (
          (find && !decision?.proposal && !decision?.routine) ||
          (asking && (find || interests.length || /cv|سيرتي/i.test(text))) ||
          /^(basketball|كرة السلة)$/i.test(text.trim())
        ) {
          const match = feed.ranked.find(
            (m) => (!interests.length || interests.includes(m.item.topic)) && !m.conflict,
          );
          const line = match
            ? {
                text:
                  titleOf(match.item, l) +
                  ' · ' +
                  dueText(match.item, l, ar, v.now) +
                  '\n' +
                  skill(match.item.topic, l) +
                  '\n' +
                  (match.item.route === 'roster'
                    ? l(
                        'Review the details before I put you on the school list.',
                        'راجع التفاصيل قبل أن أضيفك إلى قائمة المدرسة.',
                      )
                    : l('You’ll finish any registration with the organizer.', 'أكمل أي تسجيل لدى المنظّم.')),
                pick: match.item.id,
              }
            : {
                text: l(
                  'No new match right now. You can review saved events or change your interests in Explore.',
                  'لا توجد فرصة جديدة مناسبة حاليًا. راجع المحفوظات أو عدّل اهتماماتك في «استكشف».',
                ),
                pick: 'explore',
              };
          add((old) => [...old, line]);
          return;
        }
        if (decision) {
          if (decision.proposal?.kind === 'plan') draft.current = decision.proposal;
          add((old) => [...old, decision]);
          if (decision.edit) open('hold', decision.edit);
          return;
        }
        if (
          /^(?:(?:save|export|download)(?: my)? )?(?:pdf|calendar)|^(?:احفظ |تصدير )?(?:تقويم|pdf)/i.test(
            text.trim(),
          ) &&
          !/[?؟]/.test(text)
        ) {
          await output(v, ar, /pdf/i.test(text) ? 'pdf' : 'calendar');
          return reply(
            l(
              'Your plan is ready to download. Personal events are excluded.',
              'خطتك جاهزة للتحميل بدون المناسبات الخاصة.',
            ),
          );
        }
        if (!remote && /next|when|plan|schedule|خطة|التالي|متى/i.test(text))
          return reply(answerFromPlan(focus.forecast ?? v, 'brief', ar));
      } else if (
        /^(who needs support|من يحتاج للدعم)[?؟]?$/i.test(text.trim()) ||
        (!remote && /support|help|الدعم|مساعدة/i.test(text))
      ) {
        const course = v.courses.find((c) => c.id === scope.course) ?? v.courses[0];
        const room = v.rooms.find((r) => r.course === course?.id && r.id === scope.target);
        const flagged = v.students.filter(
          (s) =>
            (s.signal === 'busy' || s.signal === 'support') &&
            (v.role === 'admin' ||
              (course?.members.includes(s.id) &&
                (!scope.target || scope.target === s.id || room?.members.includes(s.id)))),
        );
        return reply(
          flagged.length
            ? l('Check in today with ', 'تابع اليوم مع ') + flagged.map((s) => s.name).join(', ')
            : l('No one has shared a concern today.', 'لم يشارك أحد طلبًا اليوم.'),
        );
      } else if (
        /^(compare deadlines|قارن المواعيد)[?؟]?$/i.test(text.trim()) ||
        (!remote && /compare|deadline|قارن|موعد/i.test(text))
      ) {
        if (!agent) go('home');
        const { groupSize, fitsByDay, sharedCount } = planningContext(v, scope.course, scope.target, effort);
        if (!groupSize || !fitsByDay) return reply(l('Link a class first.', 'اربط صفًا أولاً.'));
        const index = fitsByDay.findIndex((n) => n > groupSize / 2);
        return reply(
          index < 0
            ? l('No confirmed majority. Shared estimates', 'لا أغلبية مؤكدة. التقديرات المشتركة') +
                ' · ' +
                sharedCount +
                '/' +
                groupSize
            : stamp(plusDay(v.now.day, index), ar) +
                ' · ' +
                effort +
                l(' min fit for ', ' دقيقة تناسب ') +
                fitsByDay[index] +
                '/' +
                groupSize,
        );
      }
      if (remote) {
        // Only cloud exchanges and aggregate workload data leave the workspace.
        try {
          const answer = await requestAI(code, {
            role: v.role,
            context: planningContext(v, scope.course, scope.target, effort),
            message: text,
            history: history.current,
          });
          if (answer.source === 'safety' && answer.text) return safeReply(answer.text);
          if (answer.source !== 'model' || typeof answer.text !== 'string' || !answer.text)
            throw Error('empty');
          const unsafe = unsafeResponse(answer.text, ar);
          if (unsafe) return safeReply(unsafe.text);
          const response =
            v.role === 'student'
              ? modelReply(focus.forecast ?? v, text, answer.text)
              : {
                  text: String(answer.text)
                    .replace(/\[\[[^\]\n]{1,40}\]\]/g, '')
                    .replace(/\*\*([^*]+)\*\*/g, '$1')
                    .trim(),
                };
          if (response.proposal?.kind === 'plan') draft.current = response.proposal;
          // Never send the locally resolved task names, event details or recap back as chat history.
          history.current = [
            { role: 'user', content: text },
            {
              role: 'assistant',
              content: (response.proposal
                ? 'Proposed a draft for review.'
                : answer.text.replace(/\[\[[^\]\n]{1,40}\]\]/g, '')
              ).slice(0, 1000),
            },
          ];
          add((old) => [...old, { ...response, cloud: !('fallback' in response && response.fallback) }]);
        } catch (e) {
          if (e instanceof Error && e.message === 'locked') lock();
          fail(e instanceof Error ? e.message : 'unavailable');
          type(text);
          if (v.role === 'student' && isStartHelp(text)) return reply(startingStep(text));
          if (v.role === 'student' && v.jobs.length)
            reply(
              l('Your local schedule is still available.', 'ما زال جدولك المحلي متاحاً.') +
                '\n' +
                answerFromPlan(focus.forecast ?? v, 'next', ar),
            );
        }
        return;
      }
      reply(
        student
          ? l(
              'I can show your next session, change your plan or find opportunities. Try “Dinner tomorrow 4–6 pm”.',
              'يمكنني حجز وقت أو عرض الجلسة التالية. للأسئلة الأخرى، فعّل الذكاء الاصطناعي برمز الاختبار.',
            )
          : l('Try “Compare deadlines” or “Who needs support?”', 'جرّب «قارن المواعيد» أو «من يحتاج للدعم؟»'),
      );
    } catch {
      reply(
        l(
          'I couldn’t finish that request. Check your connection and try again.',
          'تعذّر إكمال الطلب. تحقق من الاتصال.',
        ),
      );
    } finally {
      wait(false);
    }
  }
  const access = (
    <button
      type="button"
      className="ai-access"
      disabled={pending}
      onClick={() => {
        if (remote || unlocking) lock();
        else {
          showUnlock(true);
          fail('');
        }
      }}
    >
      <LockKeyhole size={14} />
      {remote
        ? l('Lock AI', 'قفل الذكاء')
        : unlocking
          ? l('Cancel', 'إلغاء')
          : l('Unlock AI', 'تفعيل الذكاء')}
    </button>
  );
  const compose = (submit: (text: string) => void) => (
    <>
      {' '}
      {failure && (
        <p className="ai-error" role="alert">
          {errors[failure] ||
            l('Couldn’t complete that request. Please try again.', 'تعذر إتمام الطلب. حاول مرة أخرى.')}
        </p>
      )}
      {unlocking ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void unlock();
          }}
        >
          <label htmlFor="private-ai-code">{l('Private test code', 'رمز الاختبار الخاص')}</label>
          <input
            autoFocus
            id="private-ai-code"
            dir="ltr"
            type="password"
            value={entry}
            maxLength={64}
            autoComplete="off"
            onChange={(e) => setEntry(e.target.value)}
          />
          <p className="ai-notice">
            {l(
              'OpenAI receives your clips, messages, the previous exchange and a workload summary without names. Use sample data only. Closing chat locks AI.',
              'تصل المقاطع والرسائل والتبادل السابق وملخص العمل دون أسماء إلى OpenAI. استخدم بيانات تجريبية فقط. يُقفل الذكاء عند إغلاق المحادثة.',
            )}
          </p>
          <button className="primary" disabled={pending || !entry.trim()}>
            {l('Enable private AI', 'تفعيل الذكاء الخاص')}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pending && msg.trim()) {
              type('');
              submit(msg);
            }
          }}
        >
          <div className={voice ? 'composer listening' : 'composer'}>
            <textarea
              ref={input}
              dir="auto"
              readOnly={pending}
              autoFocus={expanded && !agent}
              rows={1}
              aria-label={l('Message Murshid', 'أرسل رسالة إلى مرشد')}
              value={msg}
              onChange={(e) => type(e.target.value)}
              placeholder={
                remote || agent
                  ? l('Ask Murshid…', 'اسأل مرشد…')
                  : student
                    ? l(
                        'What changed? Try “Dinner tomorrow 4–6 pm”',
                        'ما الذي تغيّر؟ جرّب «عشاء غدًا ٤–٦ مساءً»',
                      )
                    : l('Ask about deadlines or check-ins…', 'اسأل عن المواعيد أو طلبات الدعم…')
              }
              maxLength={750}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (!pending && msg.trim()) {
                    type('');
                    submit(msg);
                  }
                }
              }}
            />
            {remote && (
              <VoiceTyping
                code={code}
                disabled={busy}
                onBusy={setVoice}
                onError={fail}
                onText={(text) => {
                  const draft = [msg.trim(), text].filter(Boolean).join(' ');
                  if (draft.length > 750) return fail('long');
                  type(draft);
                  requestAnimationFrame(() => input.current?.focus());
                }}
              />
            )}
            <button
              className="primary icon"
              disabled={pending || !msg.trim()}
              aria-label={l('Send', 'إرسال')}
            >
              <ArrowUp />
            </button>
          </div>
          {!agent && (
            <p className="ai-notice">
              {remote
                ? l(
                    'OpenAI · Test data only. Review voice text before sending.',
                    'OpenAI · بيانات تجريبية فقط. راجع النص قبل الإرسال.',
                  )
                : l(
                    'Local planner · Unlock AI for conversation and voice typing.',
                    'المخطط المحلي · فعّل الذكاء للمحادثة والإملاء الصوتي.',
                  )}
            </p>
          )}
        </form>
      )}
    </>
  );
  const composer = compose(run);
  const transcript = (
    <div ref={log} className="messages" aria-live="polite">
      {!agent && !lines.length && (
        <div className="hello">
          <Clay size={92} />
          <h2>{student ? l('What changed?', 'ماذا تغيّر؟') : l('How can I help?', 'كيف أساعدك؟')}</h2>
          <p>
            {student
              ? l(
                  'Tell me what’s happening and when. I’ll show you the changes before saving.',
                  'أخبرني بالمناسبة وتوقيتها لمعاينة التغييرات قبل الحفظ.',
                )
              : l(
                  'I can check shared workloads and support requests.',
                  'يمكنني مراجعة العبء المشترك وطلبات الدعم.',
                )}
          </p>
          {suggestions.map((t) => (
            <button key={t} onClick={() => type(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {lines.map((x, i) => (
        <div key={i} className={x.mine ? 'mine' : 'theirs'}>
          {!x.mine && (
            <small className="reply-origin">
              {x.cloud ? l('Murshid', 'مرشد') : l('Your planner', 'مخططك')}
            </small>
          )}
          <span dir={/[\u0600-\u06ff]/.test(x.text) ? 'rtl' : 'auto'}>
            {x.text.split(/(\d\d:\d\d\s*(?:–|→|-)\s*\d\d:\d\d)/).map((piece, j) =>
              j % 2 ? (
                <bdi dir="ltr" key={j}>
                  {piece}
                </bdi>
              ) : (
                piece
              ),
            )}
          </span>
          {x.pick && (
            <button
              onClick={() => {
                hide();
                go('explore');
                if (x.pick !== 'explore') open('pick:' + x.pick);
              }}
            >
              {x.pick === 'explore' ? l('Open Explore', 'استكشف') : l('View opportunity', 'عرض الفرصة')}
            </button>
          )}
          {x.routine && i === previousProposal && student && (
            <button onClick={() => prepareRoutine(x.routine!)}>
              {l('Review repeating task', 'مراجعة المهمة المتكررة')}
            </button>
          )}
          {x.choices &&
            i === previousProposal &&
            x.choices.map((option, k) => (
              <button
                key={k}
                onClick={() =>
                  add((old) =>
                    old.map((line, n) =>
                      n === i
                        ? { ...line, choices: undefined, proposal: option.proposal, text: option.label }
                        : line,
                    ),
                  )
                }
              >
                {option.label}
              </button>
            ))}
          {x.proposal && v.role === 'student' && (
            <PlanPreview
              v={v}
              proposal={x.proposal}
              status={x.status ?? 'ready'}
              onStatus={(status) => updateLine(i, { status })}
              onDraftChange={(proposal) => {
                if (proposal.kind === 'plan') draft.current = proposal;
                updateLine(i, { proposal });
              }}
              closeChat={hide}
              superseded={i < previousProposal}
              afterApply={() => {
                draft.current = undefined;
              }}
            />
          )}
        </div>
      ))}
      {busy && (
        <p role="status">
          {unlocking ? l('Checking code…', 'جارٍ التحقق…') : l('Working on it…', 'لحظة من فضلك…')}
        </p>
      )}
    </div>
  );
  if (agent)
    return (
      <AgentHome
        {...agent}
        view={v}
        ar={ar}
        bridge={{
          compose,
          ask: run,
          count: lines.length,
          clear: () => {
            history.current = [];
            draft.current = undefined;
            add([]);
            type('');
            fail('');
          },
          transcript,
          busy: pending,
          remote,
          access: process.env.NODE_ENV === 'development' ? access : undefined,
        }}
      />
    );
  if (!expanded)
    return dock
      ? createPortal(
          <section className="manager-prompt" aria-label={l('Ask Murshid', 'اسأل مرشد')}>
            <div className="prompt-title">
              <Glyph />
              <strong>{l('Ask Murshid', 'اسأل مرشد')}</strong>
              {!!lines.length && (
                <button className="resume-chat" onClick={ask}>
                  {l('Resume chat', 'متابعة المحادثة')}
                </button>
              )}
              {access}
            </div>
            {composer}
            {!unlocking && !voice && (
              <div className="shortcuts">
                {suggestions.slice(0, 2).map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      type(s);
                      input.current?.focus();
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </section>,
          dock,
        )
      : null;
  return (
    <aside className="mw-chat" aria-label="Murshid">
      <header>
        <Glyph />
        <strong>Murshid</strong>
        {access}
        {dock && (
          <button
            className="icon"
            aria-label={l('Minimize chat', 'تصغير المحادثة')}
            title={l('Minimize chat', 'تصغير المحادثة')}
            onClick={minimize}
          >
            <ChevronDown />
          </button>
        )}
        <button className="icon" aria-label={l('Close chat', 'إغلاق المحادثة')} onClick={hide}>
          <X />
        </button>
      </header>
      {transcript}
      {composer}
    </aside>
  );
}
