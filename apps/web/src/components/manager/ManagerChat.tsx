import { Clay } from '@murshid/design/learning';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { arrange, clock, plusDay, inferTopics, type Student } from '@murshid/core/compass';
import { readEvent } from './events';
import { Glyph, useDesk, stamp } from './workspace-kit';
import { output } from './StudentBoard';
import { dueText, skill, titleOf } from './discovery';
type Line = { text: string; mine?: boolean; undo?: string; pick?: string };
function next(v: Student, ar: boolean) {
  const { blocks } = arrange(v.journal, v.jobs, v.now);
  return blocks.map(
    (x) => x.task.title + ' · ' + stamp(x.date, ar) + ' · ' + clock(x.at) + '–' + clock(x.end),
  );
}
export default function ManagerChat({ hide }: { hide: () => void }) {
  const { view: v, l, ar, send, open, go, feed } = useDesk();
  const [msg, type] = useState(''),
    [lines, add] = useState<Line[]>([]),
    [remote, allow] = useState(false),
    [busy, wait] = useState(false);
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
  function reply(text: string, undo?: string) {
    add((old) => [...old, { text, undo }]);
  }
  async function run(text: string) {
    if (!text.trim() || busy) return;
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
          const before = next(v, ar);
          const result = await send({ kind: 'hold', value: event.draft });
          if (result?.role !== 'student')
            return reply(
              l('I couldn’t save that. Check the date and time.', 'تعذر الحفظ. راجع التاريخ والوقت.'),
            );
          const after = next(result, ar),
            changed = after.filter((x) => !before.includes(x)),
            old = before.filter((x) => !after.includes(x));
          const gaps = arrange(result.journal, result.jobs, result.now).conflicts;
          const h = result.journal.holds.at(-1)!;
          reply(
            l('Kept free', 'حجزت لك') +
              ' · ' +
              stamp(h.date, ar) +
              ' · ' +
              clock(h.start) +
              '–' +
              clock(h.end) +
              '.\n' +
              (changed.length
                ? l('Moved', 'انتقلت') +
                  ' · ' +
                  (old[0]?.split(' · ').at(-1) ?? '') +
                  ' →\n' +
                  changed.slice(0, 4).join('\n')
                : gaps.length
                  ? ''
                  : l('Everything else still fits.', 'باقي المهام في موعدها.')) +
              (gaps.length
                ? '\n' +
                  gaps
                    .map((g) => g.task.title + ' · ' + g.minutes + l(' min won’t fit.', ' دقيقة خارج الخطة.'))
                    .join('\n')
                : ''),
            h.id,
          );
          go('home');
          return;
        }
        if (/pdf|calendar|تقويم/i.test(text)) {
          await output(v, ar, /pdf/i.test(text) ? 'pdf' : 'calendar');
          return reply(
            l(
              'Your plan is ready to download. Personal events are excluded.',
              'خطتك جاهزة للتحميل بدون المناسبات الخاصة.',
            ),
          );
        }
        if (/next|when|plan|schedule|خطة|التالي|متى/i.test(text)) {
          return reply(
            next(v, ar).slice(0, 5).join('\n') ||
              l(
                'No sessions on the schedule. Check Work for any deadline that needs more time.',
                'لا جلسات مجدولة. راجع المواعيد التي تحتاج وقتًا.',
              ),
          );
        }
      } else if (/support|help|الدعم|مساعدة/i.test(text)) {
        const flagged = v.students.filter((s) => s.signal === 'busy' || s.signal === 'support');
        return reply(
          flagged.length
            ? l('Check in today with ', 'تابع اليوم مع ') + flagged.map((s) => s.name).join(', ')
            : l('No one has shared a concern today.', 'لم يشارك أحد طلبًا اليوم.'),
        );
      } else if (/compare|deadline|قارن|موعد/i.test(text)) {
        go('home');
        return reply(
          v.courses
            .map((k) => {
              const list = v.students.filter((p) => k.members.includes(p.id));
              for (let i = 0; i < 7; i++) {
                const n = list.filter((p) => (p.capacity?.[i]?.minutes ?? 0) >= 30).length;
                if (n > list.length / 2)
                  return (
                    k.name +
                    ' · 30 ' +
                    l('min', 'د') +
                    ' · ' +
                    stamp(plusDay(v.now.day, i), ar) +
                    ' · ' +
                    n +
                    '/' +
                    list.length
                  );
              }
              return (
                k.name + ' · ' + l('No confirmed majority for 30 minutes.', 'لا أغلبية مؤكدة لمدة ٣٠ دقيقة.')
              );
            })
            .join('\n') || l('Link a class first.', 'اربط صفًا أولاً.'),
        );
      }
      if (remote) {
        const result = await fetch('/api/manager', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: v.role, language: ar ? 'ar' : 'en', today: v.now.day, message: text }),
          signal: AbortSignal.timeout(16000),
        });
        if (result.ok) {
          const answer = await result.json();
          if (answer.source === 'model' && answer.text) return reply(answer.text);
        }
        return reply(
          l(
            'Cloud replies are offline. Your local planning tools still work.',
            'الردود السحابية غير متاحة. التخطيط المحلي يعمل.',
          ),
        );
      }
      reply(
        student
          ? l(
              'For a private change, try “Birthday tomorrow 5–7 pm”. I can also show your next session or save your PDF.',
              'جرّب «عيد ميلاد غدا 5-7 مساء». يمكنني عرض جلستك التالية أو حفظ PDF.',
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
  return (
    <aside className="mw-chat" aria-label="Murshid">
      <header>
        <Glyph />
        <strong>Murshid</strong>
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
                    'Tell me what’s happening and when. I’ll adjust the work around it.',
                    'أخبرني بالمناسبة وتوقيتها لأرتب مهامك حولها.',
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
            {x.text}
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
            {x.undo && v.role === 'student' && v.journal.holds.some((h) => h.id === x.undo) && (
              <button
                onClick={async () => {
                  if (await send({ kind: 'release', id: x.undo! }))
                    reply(l('Removed. I checked your plan again.', 'ألغيت الموعد وعدّلت الخطة.'));
                }}
              >
                {l('Undo', 'تراجع')}
              </button>
            )}
          </div>
        ))}
        {busy && <p>•••</p>}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(msg);
        }}
      >
        <div className="composer">
          <textarea
            autoFocus
            aria-label={l('Message Murshid', 'أرسل رسالة إلى مرشد')}
            value={msg}
            onChange={(e) => type(e.target.value)}
            placeholder={
              student ? l('Dinner tonight at 7…', 'عشاء اليوم الساعة ٧…') : l('Ask Murshid', 'اسأل مرشد')
            }
            maxLength={750}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                run(msg);
              }
            }}
          />
          <button className="primary icon" disabled={busy || !msg.trim()} aria-label={l('Send', 'إرسال')}>
            <ArrowUp />
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={remote} onChange={(e) => allow(e.target.checked)} />
          {l(
            'Send unmatched messages to cloud AI. Leave out personal details.',
            'أرسل الرسائل غير المطابقة للذكاء السحابي دون معلومات خاصة.',
          )}
        </label>
      </form>
    </aside>
  );
}
