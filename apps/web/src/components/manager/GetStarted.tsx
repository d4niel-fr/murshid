import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Student } from '@murshid/core/compass';
import { useDesk } from './workspace-kit';
import { EVENT, STEPS, hideSteps, markStep, readSteps, type Step } from './onboarding';

/** "Get started": five first steps on Today, each one a tap away, ticked as the student does them. */
export function GetStarted({ v }: { v: Student }) {
  const { l, ask, open, go } = useDesk();
  const who = v.actor.id;
  const [state, set] = useState<{ done: Step[]; hidden: boolean } | null>(null);
  useEffect(() => {
    const load = () => set(readSteps(who));
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener(EVENT, load);
      window.removeEventListener('storage', load);
    };
  }, [who]);
  if (!state || state.hidden) return null;
  const items: Record<Step, { title: string; body: string; act: () => void }> = {
    ask: {
      title: l('Ask Murshid anything', 'اسأل مرشد أي شيء'),
      body: l('Try “What should I do first?” or “Dinner tomorrow at 6 pm”.', 'جرّب «بماذا أبدأ؟» أو «عشاء غدا الساعة 6 مساء».'),
      act: () => ask(l('What should I do first?', 'بماذا أبدأ؟')),
    },
    own: {
      title: l('Add something on your plate', 'أضف مهمة عليك'),
      body: l('A test, a project or a personal goal. I’ll split it into sessions.', 'اختبار أو مشروع أو هدف شخصي، وسأقسّمه إلى جلسات.'),
      act: () => open('own'),
    },
    rhythm: {
      title: l('Set your rhythm', 'اضبط إيقاعك'),
      body: l('Your study hours, focus length and regular activities.', 'ساعات الدراسة ومدة التركيز وأنشطتك الثابتة.'),
      act: () => {
        markStep(who, 'rhythm');
        go('settings');
      },
    },
    explore: {
      title: l('Discover events that fit you', 'اكتشف فعاليات تناسبك'),
      body: l('Competitions, clubs and school events matched to your goals.', 'مسابقات ونوادٍ وفعاليات مدرسية تناسب أهدافك.'),
      act: () => {
        markStep(who, 'explore');
        go('explore');
      },
    },
    load: {
      title: l('Tell school how the load feels', 'أخبر المدرسة بمستوى الضغط'),
      body: l('Private by default. You choose what to share.', 'خاص افتراضيًا، وأنت تختار ما تشاركه.'),
      act: () => {
        document.getElementById('mw-load')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    },
  };
  const count = state.done.length;
  const all = count === STEPS.length;
  return (
    <section className="paper stack getStarted" aria-labelledby="gs-title">
      <div className="row">
        <h2 id="gs-title">{all ? l('You’re all set', 'أنت جاهز') : l('Get started', 'ابدأ هنا')}</h2>
        <small>
          {count} / {STEPS.length}
        </small>
        <button className="icon" aria-label={l('Hide get started', 'إخفاء البداية')} onClick={() => hideSteps(who)}>
          <X />
        </button>
      </div>
      <div className="gs-bar" aria-hidden="true">
        <i style={{ width: `${(count / STEPS.length) * 100}%` }} />
      </div>
      {all ? (
        <p>{l('Murshid now knows your week. Ask anything any time from the box under your next task.', 'يعرف مرشد أسبوعك الآن. اسأل أي شيء من المربع تحت مهمتك التالية.')}</p>
      ) : (
        <ol>
          {STEPS.map((id, n) => {
            const done = state.done.includes(id);
            return (
              <li key={id} className={done ? 'done' : undefined}>
                <button onClick={items[id].act}>
                  <span className="gs-n">{done ? <Check /> : n + 1}</span>
                  <span>
                    <strong>{items[id].title}</strong>
                    <small>{items[id].body}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
