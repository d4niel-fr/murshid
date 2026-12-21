import { createPortal } from 'react-dom';
import { PlanPreview } from './PlanPreview';
import { parsePlan, planningContext, type Proposal } from './proposals';
import { Clay } from '@murshid/design/learning';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, X, LockKeyhole } from 'lucide-react';
import { arrange, clock, plusDay, inferTopics, type Student } from '@murshid/core/compass';
import { requestAI, isPlanLookup, type Turn } from '@/lib/manager-ai';
import VoiceTyping from './VoiceTyping';
import { readEvent } from './events';
import { Glyph, useDesk, stamp } from './workspace-kit';
import { output } from './StudentBoard';
import { dueText, skill, titleOf } from './discovery';
type Line = { model?: string; text: string; mine?: boolean; proposal?: Proposal; pick?: string };
function next(v: Student, ar: boolean) {
  const { blocks } = arrange(v.journal, v.jobs, v.now);
  return blocks.map(
    (x) => x.task.title + ' · ' + stamp(x.date, ar) + ' · ' + clock(x.at) + '–' + clock(x.end),
  );
}
export default function ManagerChat({
  hide,
  expanded,
  dock,
}: {
  hide: () => void;
  expanded: boolean;
  dock: HTMLDivElement | null;
}) {
  const { view: v, l, ar, ask, scope, effort, open, go, feed } = useDesk();
  const [msg, type] = useState(''),
    [lines, add] = useState<Line[]>([]),
    [code, setCode] = useState(''),
    [entry, setEntry] = useState(''),
    [unlocking, showUnlock] = useState(false),
    [failure, fail] = useState(''),
    [voice, setVoice] = useState(false),
    [busy, wait] = useState(false);
  const history = useRef<Turn[]>([]);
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
  const first = v.role === 'student' ? arrange(v.journal, v.jobs, v.now).blocks[0] : undefined;
  const example = first
    ? l('Dinner ', 'عشاء ') + first.date + ' ' + clock(first.at) + '–' + clock(Math.min(first.at + 60, 1439))
    : l('Dinner tomorrow from 4 to 6 pm', 'عشاء غدا من 4 إلى 6 مساء');
  const suggestions = student
    ? [example, prompt, l('Find opportunities', 'اكتشف الفرص'), l('Save my PDF', 'احفظ PDF')]
    : [l('Who needs support?', 'من يحتاج للدعم؟'), l('Compare deadlines', 'قارن المواعيد')];
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines, busy]);
  function reply(text: string, proposal?: Proposal) {
    add((old) => [...old, { text, proposal }]);
  }
  async function run(text: string) {
    if (!text.trim() || pending || unlocking) return;
    if (!expanded) ask();
    fail('');
    type('');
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
        const event = readEvent(text, v.now);
        if (
          (find && !event?.exact) ||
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
        if (event) {
          if (!event.exact) {
            reply(l('Check the time before I move anything.', 'تحقق من الموعد قبل التعديل.'));
            open('hold', event.draft);
            return;
          }
          return reply(l('Here’s what would change.', 'إليك التغييرات المقترحة.'), {
            kind: 'hold',
            value: event.draft,
          });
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
        if (isPlanLookup(text) || (!remote && /next|when|plan|schedule|خطة|التالي|متى/i.test(text))) {
          return reply(
            next(v, ar).slice(0, 5).join('\n') ||
              l(
                'No sessions on the schedule. Check Work for any deadline that needs more time.',
                'لا جلسات مجدولة. راجع المواعيد التي تحتاج وقتًا.',
              ),
          );
        }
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
        go('home');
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
          if (answer.source !== 'model' || !answer.text) throw Error('empty');
          const suggestion = parsePlan(answer.text, v.now.day);
          const textOnly =
            suggestion.text ||
            (suggestion.plan && student
              ? l('Review the suggested tasks below.', 'راجع المهام المقترحة أدناه.')
              : l('Please specify the task, time needed and deadline.', 'حدّد المهمة ومدتها وموعدها.'));
          history.current = [
            ...history.current,
            { role: 'user' as const, content: text },
            { role: 'assistant' as const, content: textOnly.slice(0, 1000) },
          ].slice(-2);
          add((old) => [
            ...old,
            {
              proposal: student ? suggestion.plan : undefined,
              text: textOnly.replace(/\*\*([^*]+)\*\*/g, '$1'),
              model: answer.model,
            },
          ]);
        } catch (e) {
          if (e instanceof Error && e.message === 'locked') lock();
          fail(e instanceof Error ? e.message : 'unavailable');
          type(text);
          if (v.role === 'student' && v.jobs.length)
            reply(
              l('Your local schedule is still available.', 'ما زال جدولك المحلي متاحاً.') +
                '\n' +
                next(v, ar).slice(0, 3).join('\n'),
            );
        }
        return;
      }
      reply(
        student
          ? l(
              'I can block time or show your next session. For other questions, unlock AI with a private test code.',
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
  const composer = (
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
            run(msg);
          }}
        >
          <div className={voice ? 'composer listening' : 'composer'}>
            <textarea
              ref={input}
              dir="auto"
              readOnly={pending}
              autoFocus={expanded}
              rows={1}
              aria-label={l('Message Murshid', 'أرسل رسالة إلى مرشد')}
              value={msg}
              onChange={(e) => type(e.target.value)}
              placeholder={
                remote
                  ? l('Ask Murshid…', 'اسأل مرشد…')
                  : student
                    ? l('What changed? Try “Dinner tomorrow 4–6 pm”', 'ما الذي تغيّر؟ جرّب «عشاء غدًا ٤–٦ مساءً»')
                    : l('Ask about deadlines or check-ins…', 'اسأل عن المواعيد أو طلبات الدعم…')
              }
              maxLength={750}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  run(msg);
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
        </form>
      )}
    </>
  );
  if (!expanded)
    return dock
      ? createPortal(
          <section className="manager-prompt" aria-label={l('Ask Murshid', 'اسأل مرشد')}>
            <div className="prompt-title">
              <Glyph />
              <strong>{l('Ask Murshid', 'اسأل مرشد')}</strong>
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
        <button className="icon" aria-label={l('Close chat', 'إغلاق المحادثة')} onClick={hide}>
          <X />
        </button>
      </header>
      <div ref={log} className="messages" aria-live="polite">
        {!lines.length && (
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
                {x.model === 'gpt-6.1-terra'
                  ? 'GPT-6.1 Terra'
                  : x.model === 'gpt-6-luna'
                    ? 'GPT-6 Luna'
                    : l('Local planner', 'المخطط المحلي')}
              </small>
            )}
            <span dir="auto">{x.text}</span>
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
            {x.proposal && v.role === 'student' && (
              <PlanPreview v={v} proposal={x.proposal} closeChat={hide} />
            )}
          </div>
        ))}
        {busy && (
          <p role="status">
            {unlocking ? l('Checking code…', 'جارٍ التحقق…') : l('Working on it…', 'لحظة من فضلك…')}
          </p>
        )}
      </div>
      {composer}
    </aside>
  );
}
