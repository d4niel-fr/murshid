'use client';
import { useState, useEffect, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { Clay } from '@murshid/design/learning';
import { ask, blankProfile, type Profile, type Role, type Space, type Topic } from './plan';

export default function Interview({
  space,
  role,
  ar,
  finish,
  cancel,
}: {
  space: Space;
  role: Role;
  ar: boolean;
  finish: (profile: Profile) => void;
  cancel?: () => void;
}) {
  const l = (a: string, b: string) => (ar ? b : a);
  const [p, update] = useState(() => {
    const profile = space.profiles[role] ?? blankProfile();
    const join = role === 'student' && new URLSearchParams(location.search).get('join') === 'teacher';
    const group = join ? space.profiles.teacher?.group : space.classes.length === 1 ? space.classes[0] : '';
    return { ...profile, group: profile.group || group || '' };
  });
  const [i, step] = useState(0);
  const [error, showError] = useState('');
  const [model, question] = useState<{ topic: Topic; text: string }>();
  const topics: Topic[] =
    role === 'student'
      ? ['name', 'class', 'subjects', 'interests', 'hours', 'place', 'commitment']
      : role === 'admin'
        ? ['school', 'class']
        : ['teacher', 'class', 'subjects'];
  const topic = topics[i];
  const specs: Record<Topic, [string, string, keyof Omit<Profile, 'days'>, string]> = {
    name: [
      'Hi, I’m Murshid. What should I call you?',
      'أهلاً، أنا مرشد. بم أناديك؟',
      'name',
      l('A nickname is enough', 'يكفي اسم مختصر'),
    ],
    school: ['What should we call this school?', 'ما اسم المدرسة؟', 'name', l('School name', 'اسم المدرسة')],
    teacher: ['What should your class call you?', 'بم يناديك طلابك؟', 'name', l('Display name', 'اسم العرض')],
    class: ['Which grade and section?', 'ما صفك وشعبتك؟', 'group', l('Grade and section', 'الصف والشعبة')],
    subjects: [
      role === 'student' ? 'Which subjects are you taking?' : 'Which subjects do you teach?',
      role === 'student' ? 'ما المواد التي تدرسها؟' : 'ما المواد التي تدرّسها؟',
      'subjects',
      l('Separate subjects with commas', 'افصل بين المواد بفواصل'),
    ],
    interests: [
      'What do you love doing after school?',
      'ما هوايتك بعد المدرسة؟',
      'interests',
      l('Hobbies or activities', 'الهوايات أو الأنشطة'),
    ],
    hours: ['When can I fit in schoolwork?', 'متى يناسبك العمل على واجباتك؟', 'start', ''],
    place: [
      'Where do you work best?',
      'أين تفضل الدراسة؟',
      'place',
      l('A general setting, no address', 'مكان عام، دون عنوان'),
    ],
    commitment: [
      p.interests
        ? 'When should I keep time free for ' + p.interests + '?'
        : 'Any regular time I should keep free?',
      'هل لديك أوقات تودّ أن تظل خالية؟',
      'activity',
      l('Activity', 'نشاط'),
    ],
  };
  const [en, arabic, key, placeholder] = specs[topic];
  const optional = ['interests', 'commitment', 'place'].includes(topic);
  const last = i === topics.length - 1;
  function patch(changes: Partial<Profile>) {
    update((old) => ({ ...old, ...changes }));
    showError('');
  }
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void ask(role, ar, { topic }, ctrl.signal).then((a) => {
        if (!ctrl.signal.aborted && a.source === 'model' && a.text) question({ topic, text: a.text });
      });
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [topic, role, ar]);
  function advance(skip = false) {
    const draft = { ...p, [key]: skip ? '' : p[key].trim() };
    if (!skip && !draft[key]) return showError(l('Add an answer to continue.', 'أدخل إجابة للمتابعة.'));
    if (topic === 'hours' && (!p.end || p.start >= p.end))
      return showError(l('Choose a finish time after the start.', 'اختر وقت انتهاء بعد البداية.'));
    if (topic === 'commitment' && !skip && (!p.from || !p.to || p.from >= p.to || !p.days.length))
      return showError(l('Choose at least one day and a time range.', 'اختر يومًا وفترة زمنية.'));
    if (topic === 'interests' && !p.activity) draft.activity = draft.interests;
    if (skip && topic === 'commitment') {
      draft.days = [];
      draft.from = '';
      draft.to = '';
    }
    if (last) return finish(draft);
    patch(draft);
    step(i + 1);
  }
  const isTime = topic === 'hours';
  const chips =
    topic === 'class'
      ? space.classes
      : topic === 'place'
        ? [l('Home', 'المنزل'), l('Library', 'المكتبة'), l('School', 'المدرسة')]
        : [];
  return (
    <section className="interview">
      <div className="introTop">
        <button
          className="face"
          aria-label={l('Back', 'رجوع')}
          onClick={() => {
            showError('');
            if (i > 0) step(i - 1);
            else if (cancel) cancel();
            else location.assign('/demo?view=self');
          }}
        >
          <ArrowLeft size={19} />
        </button>
        <div className="milestones">
          {topics.map((t, n) => (
            <span key={t} className={n <= i ? 'lit' : ''} />
          ))}
        </div>
        {cancel ? (
          <button className="face" aria-label={l('Close', 'إغلاق')} onClick={cancel}>
            <X size={20} />
          </button>
        ) : (
          <small>
            {i + 1} / {topics.length}
          </small>
        )}
      </div>
      <form
        key={topic}
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          advance();
        }}
      >
        <Clay size={114} />
        <small>
          {model?.topic === topic ? 'Murshid · AI' : 'Murshid'} · {l('Getting to know you', 'لنتعرف عليك')}
        </small>
        <h1 id="interview-title">{model?.topic === topic ? model.text : l(en, arabic)}</h1>
        {topic === 'class' && (
          <p>
            {l(
              'Use the same class in each role to share assignments.',
              'اختر الصف نفسه في كل دور لمشاركة الواجبات.',
            )}
          </p>
        )}
        {isTime && (
          <p>
            {l(
              'I’ll keep evenings clear after your finish time. You can change this later.',
              'سيبقى المساء خاليًا بعد وقت الانتهاء. يمكنك التعديل لاحقًا.',
            )}
          </p>
        )}
        {!isTime && (
          <input
            aria-labelledby="interview-title"
            autoComplete="off"
            name={key}
            maxLength={['interests', 'subjects'].includes(key) ? 100 : 38}
            placeholder={placeholder}
            value={p[key]}
            onChange={(e) => patch({ [key]: e.target.value })}
          />
        )}
        {chips.length > 0 && (
          <div className="options">
            {chips.map((ch) => (
              <button type="button" key={ch} aria-pressed={p[key] === ch} onClick={() => patch({ [key]: ch })}>
                {ch}
              </button>
            ))}
          </div>
        )}
        {topic === 'commitment' && (
          <div className="weekdays">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button
                type="button"
                key={d}
                aria-pressed={p.days.includes(d)}
                onClick={() =>
                  patch({ days: p.days.includes(d) ? p.days.filter((v) => v !== d) : [...p.days, d] })
                }
              >
                {new Date(2024, 8, 1 + d).toLocaleDateString(ar ? 'ar' : 'en', { weekday: 'short' })}
              </button>
            ))}
          </div>
        )}
        {(isTime || topic === 'commitment') && (
          <div className="split">
            <label>
              {l('From', 'من')}
              <input
                type="time"
                name="from"
                value={isTime ? p.start : p.from}
                onChange={(e) => patch({ [isTime ? 'start' : 'from']: e.target.value })}
              />
            </label>
            <label>
              {l('Until', 'إلى')}
              <input
                type="time"
                name="until"
                value={isTime ? p.end : p.to}
                onChange={(e) => patch({ [isTime ? 'end' : 'to']: e.target.value })}
              />
            </label>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="submitLine">
          {optional && (
            <button type="button" onClick={() => advance(true)}>
              {l('Skip', 'تخطَّ')}
            </button>
          )}
          <button className="mainBtn" type="submit">
            {last ? (
              <>
                {l('Open my dashboard', 'افتح لوحتي')}
                <Check size={18} />
              </>
            ) : (
              <>
                {l('Continue', 'متابعة')}
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </form>
      <p className="footnote">
        {l(
          'This demo saves answers in this browser. All three roles share one workspace. Use a nickname and leave out contact details.',
          'تُحفظ إجاباتك في هذا المتصفح، وتتشارك الأدوار الثلاثة مساحة واحدة. استخدم اسمًا مستعارًا دون معلومات الاتصال.',
        )}
      </p>
    </section>
  );
}
