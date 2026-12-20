import { useState } from 'react';
import { Sheet, Submit, form, val, read, key, useDesk } from './workspace-kit';
import { minute, plusDay, type Person } from '@murshid/core/compass';
export function Sandbox() {
  const { view: v, l, send, open, close, notice, dialog } = useDesk();
  const [box] = useState(read);
  const [sure, ask] = useState(false);
  const students = box.students,
    teachers = box.teachers,
    roles = ['student', 'teacher', 'admin'];
  const people = v.role === 'teacher' ? teachers : v.role === 'student' ? students : [];
  const uid = () => crypto.randomUUID();
  function find(list: Person[], name: string) {
    const p = list.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (p) return p.id;
    const id = uid();
    list.push({ id, name });
    return id;
  }
  if (dialog === 'course')
    return (
      <Sheet title={l('Set up a class', 'إنشاء صف')}>
        <form
          onSubmit={form(async (d) => {
            if (!val(d, 'name') || !val(d, 'teacher')) return;
            const names = val(d, 'roster')
              .split(/[,،\n]/)
              .map((s) => s.trim())
              .filter(Boolean);
            if (!names.length && !d.has('me'))
              return notice(l('Include at least one student.', 'أضف طالبًا واحدًا على الأقل.'));
            const result = await send(
              (c) => {
                const teacher = find(c.teachers, val(d, 'teacher'));
                const members = names.map((n) => find(c.students, n));
                if (d.has('me')) {
                  const student = c.selected?.student || students[0]?.id || find(c.students, 'Me');
                  members.unshift(student);
                  c.selected = { ...c.selected, student };
                }
                c.courses.push({ id: uid(), teacher, members: [...new Set(members)], name: val(d, 'name') });
                c.selected = { ...c.selected, teacher };
              },
              l('Class linked', 'تم ربط الصف'),
            );
            if (result) close();
          })}
        >
          <p>
            {l(
              'Demo only. In a connected school these names come from Microsoft. Reuse a name to link classes.',
              'للتجربة فقط. في المدرسة المتصلة تأتي الأسماء من مايكروسوفت. كرّر الاسم لربط الصفوف.',
            )}
          </p>
          <label>
            {l('Class', 'الصف')}
            <input name="name" placeholder="10B · Physics" required maxLength={50} />
          </label>
          <label>
            {l('Teacher alias', 'اسم المعلّم')}
            <input name="teacher" list="teachers" required maxLength={50} />
            <datalist id="teachers">
              {teachers.map((t) => (
                <option key={t.id}>{t.name}</option>
              ))}
            </datalist>
          </label>
          <label>
            {l('Student aliases, separated by commas', 'أسماء الطلاب مفصولة بفواصل')}
            <textarea name="roster" maxLength={500} />
          </label>
          <label className="check">
            <input type="checkbox" name="me" defaultChecked />
            {l('Include my demo student', 'أضف طالب التجربة الخاص بي')}
          </label>
          <Submit>{l('Assign class', 'إسناد الصف')}</Submit>
        </form>
      </Sheet>
    );
  if (dialog === 'source')
    return (
      <Sheet title={l('Try a Teams notice', 'جرّب إشعار تيمز')}>
        <form
          onSubmit={form(async (d) => {
            const title = val(d, 'title'),
              course = val(d, 'course');
            if (!title || !course) return;
            const url = val(d, 'url') || 'https://teams.microsoft.com/';
            if (!/^https:\/\/teams\.(microsoft\.com|cloud\.microsoft)\//i.test(url))
              return notice(l('Use a Teams link.', 'استخدم رابط تيمز.'));
            const result = await send(
              (c) => {
                const k = c.courses.find((x) => x.id === course)!;
                const id = v.actor.id;
                c.work.push({
                  id: uid(),
                  title,
                  course,
                  subject: k.name,
                  recipients: d.has('all') ? null : [id!],
                  minutes: +val(d, 'minutes'),
                  due: val(d, 'due'),
                  by: minute(val(d, 'by')),
                  url,
                });
              },
              l('Notice added to the demo plan.', 'تمت إضافة الإشعار للخطة التجريبية.'),
            );
            if (result) close();
          })}
        >
          <p>
            {l(
              'Simulate a read from Teams with a sample title and deadline. This browser has no connection to your school.',
              'حاكِ قراءة واجب من تيمز بعنوان وموعد تجريبيين. لا اتصال بالمدرسة هنا.',
            )}
          </p>
          {box.courses.some((k) => k.members.includes(v.actor.id)) ? (
            <>
              <label>
                {l('Class', 'الصف')}
                <select name="course">
                  {box.courses
                    .filter((k) => k.members.includes(v.actor.id))
                    .map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {l('Assignment title', 'عنوان الواجب')}
                <input name="title" maxLength={100} required />
              </label>
              <div className="pair">
                <label>
                  {l('Due', 'التسليم')}
                  <input
                    name="due"
                    type="date"
                    min={v.now.day}
                    defaultValue={plusDay(v.now.day, 2)}
                    required
                  />
                </label>
                <label>
                  {l('Time', 'الوقت')}
                  <input name="by" type="time" defaultValue="09:00" required />
                </label>
              </div>
              <label>
                {l('Minutes', 'الدقائق')}
                <input type="number" name="minutes" min={5} max={600} defaultValue={45} required />
              </label>
              <label>
                {l('Teams link (optional)', 'رابط تيمز (اختياري)')}
                <input type="url" name="url" maxLength={1200} />
              </label>
              <label className="check">
                <input name="all" type="checkbox" defaultChecked />
                {l('For the whole demo class', 'لكل الصف التجريبي')}
              </label>
              <Submit>{l('Import into demo', 'جلب للتجربة')}</Submit>
            </>
          ) : (
            <>
              <p>
                {l(
                  'First create a class in the admin demo and include your student.',
                  'أنشئ صفًا في تجربة الإدارة وأضف الطالب أولًا.',
                )}
              </p>
              <a className="action" href="/demo/admin?setup=1">
                {l('Set up class →', 'أنشئ صفًا ←')}
              </a>
            </>
          )}
        </form>
      </Sheet>
    );
  return (
    <Sheet title={l('Demo workspace', 'مساحة التجربة')}>
      <p>
        {l(
          'All roles share this browser. Use aliases and sample information only.',
          'كل الأدوار تشترك في هذا المتصفح. استخدم بيانات افتراضية فقط.',
        )}
      </p>
      <div className="stack">
        {roles.map((r, i) => (
          <a key={r} className={'action ' + (v.role === r ? 'tint' : '')} href={'/demo/' + r}>
            {[l('Student', 'طالب'), l('Teacher', 'معلم'), l('Supervisor', 'مشرف')][i]} ↗
          </a>
        ))}
      </div>
      {v.role !== 'admin' && people.length > 0 && (
        <label>
          {l('View as', 'اعرض باسم')}
          <select
            value={v.actor.id}
            onChange={async (e) => {
              const id = e.target.value;
              await send((c) => {
                c.selected = { ...c.selected, [v.role]: id };
              });
              close();
            }}
          >
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {v.role === 'student' && (
        <button className="action" onClick={() => open('source')}>
          {l('Try a Teams notice', 'جرّب إشعار تيمز')}
        </button>
      )}
      <a className="action" href="/">{l('Murshid home','صفحة مرشد الرئيسية')}</a>
      {sure ? (
        <div className="resetAsk" role="group" aria-label={l('Reset the demo', 'إعادة ضبط التجربة')}>
          <p>{l('Go back to the sample school? Changes made in this browser will be lost.', 'هل تريد العودة إلى المدرسة النموذجية؟ ستُفقد التغييرات في هذا المتصفح.')}</p>
          <button
            className="action"
            autoFocus
            onClick={() => {
              localStorage.removeItem(key);
              for (const k of Object.keys(localStorage)) if (k.startsWith('murshid:get-started:')) localStorage.removeItem(k);
              location.replace('/demo?view=self');
            }}
          >
            {l('Reset', 'إعادة الضبط')}
          </button>
          <button className="quiet" onClick={() => ask(false)}>
            {l('Keep my changes', 'أبقِ تغييراتي')}
          </button>
        </div>
      ) : (
        <button className="quiet" onClick={() => ask(true)}>
          {l('Reset demo data', 'إعادة ضبط التجربة')}
        </button>
      )}
    </Sheet>
  );
}
