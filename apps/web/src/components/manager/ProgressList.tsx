import { useState } from 'react';
import { Check, ChevronRight, ListFilter, Search, Users } from 'lucide-react';
import { Initials } from '@murshid/design/panels';
import type { Staff } from '@murshid/core/compass';
import { useDesk, stamp } from './workspace-kit';

type People = Staff['students'];

export function ProgressList({ v, list, urgent }: { v: Staff; list: People; urgent: People }) {
  const { l, ar, send, tab } = useDesk();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const admin = v.role === 'admin';
  const signals = {
    okay: l('Doing okay', 'بخير'),
    busy: l('Overwhelmed', 'مرهق'),
    support: l('Check-in requested', 'طلب متابعة'),
    followed: l('Followed up today', 'تمت المتابعة اليوم'),
    off: l('No check-in', 'لا مشاركة'),
  };
  const needsHelp = new Set(urgent.map((s) => s.id));
  const q = query.trim().toLocaleLowerCase();
  const visible = list
    .filter(
      (s) =>
        s.name.toLocaleLowerCase().includes(q) &&
        (filter === 'all' || (filter === 'urgent' ? needsHelp.has(s.id) : s.review === v.now.day)),
    )
    .sort((a, b) => Number(needsHelp.has(b.id)) - Number(needsHelp.has(a.id)));
  return (
    <section className="paper stack mw-roster" data-point={admin ? 'plan' : undefined}>
      <header>
        <h2>
          {l('Progress checks', 'متابعة الطلاب')}
          <span className="mw-count">{list.length}</span>
        </h2>
        {list.length > 0 && (
          <div className="row roster-filters">
            <label className="mw-field">
              <Search />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={l('Search students', 'ابحث عن طالب')}
                placeholder={l('Search students', 'ابحث عن طالب')}
              />
            </label>
            <label className="mw-field">
              <ListFilter />
              <select
                aria-label={l('Filter students', 'تصفية الطلاب')}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">{l('All', 'الكل')}</option>
                <option value="urgent">{l('Needs attention', 'بحاجة لمتابعة')}</option>
                {admin && <option value="reviewed">{l('Reviewed today', 'تمت المراجعة اليوم')}</option>}
              </select>
            </label>
          </div>
        )}
      </header>
      {list.length > 0 ? (
        <>
          <div className="mw-table" data-rows="">
            <div className="mw-table-head" aria-hidden="true">
              <span>{l('Student', 'الطالب')}</span>
              <span>{l('Check-in', 'الحالة')}</span>
              <span>{l('Work done', 'المنجز')}</span>
            </div>
            {!visible.length && (
              <div className="mw-small-empty">
                <span>{l('No matching students.', 'لم يتم العثور على طلاب.')}</span>
                <button
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                >
                  {l('Clear filters', 'مسح التصفية')}
                </button>
              </div>
            )}
            {visible.map((p) => (
              <details key={p.id}>
                <summary data-row="">
                  <span className="mw-name">
                    <Initials name={p.name} />
                    <strong>{p.name}</strong>
                    {admin && p.review === v.now.day && (
                      <span className="mw-reviewed" title={l('Reviewed today', 'تمت المراجعة اليوم')}>
                        <Check />
                        <span className="sr-only">{l('Reviewed today', 'تمت المراجعة اليوم')}</span>
                      </span>
                    )}
                  </span>
                  <span className="mw-signal" data-kind={p.review === v.now.day && (p.signal === 'support' || p.signal === 'busy') ? 'okay' : p.signal}>
                    <i />
                    {p.review === v.now.day && p.signal !== 'okay' && p.signal !== 'off' ? signals.followed : signals[p.signal]}
                  </span>
                  <span className="mw-done">
                    <span className="mw-track">
                      <i style={{ width: (p.total ? (100 * p.done) / p.total : 0) + '%' }} />
                    </span>
                    <span dir="ltr">
                      {p.done}/{p.total}
                    </span>
                  </span>
                  <ChevronRight />
                </summary>
                <div className="mw-detail">
                  <p>
                    {p.capacity
                      ? l('Scheduled', 'مجدول') +
                        ' ' +
                        p.planned.length +
                        ' · ' +
                        l('Needs more time', 'يحتاج وقتًا') +
                        ' ' +
                        p.risk
                      : l('Workload estimates are private.', 'تقديرات العبء خاصة.')}
                  </p>
                  {p.load.map((w, i) => (
                    <div key={i} className="line">
                      <strong>{w.subject}</strong>
                      <span>
                        {stamp(w.due, ar)} · {w.minutes} {l('min', 'د')}
                      </span>
                    </div>
                  ))}
                  {admin && (
                    <form
                      className="stack mw-follow"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        const outcome = String(f.get('outcome') || '');
                        const note = String(f.get('note') || '').trim();
                        const box = e.currentTarget;
                        void send(
                          { kind: 'review', id: p.id, outcome, ...(note ? { note } : {}) },
                          l('Follow-up recorded', 'سُجلت المتابعة'),
                        ).then(() => box.reset());
                      }}
                    >
                      {p.followUp && (
                        <p className="mw-caption">
                          {l('Last follow-up', 'آخر متابعة')} · {stamp(p.followUp.date, ar)}
                          {p.followUp.admin && p.followUp.admin !== 'admin' ? ' · ' + p.followUp.admin : ''}
                          {p.followUp.outcome ? ' · ' + p.followUp.outcome : ''}
                          {p.followUp.note ? ': ' + p.followUp.note : ''}
                        </p>
                      )}
                      <div className="row">
                        <select name="outcome" required aria-label={l('What happened', 'ما الذي تم')} defaultValue="">
                          <option value="" disabled>
                            {l('Choose what happened', 'اختر ما تم')}
                          </option>
                          {[
                            l('Spoke with the student', 'تحدثت مع الطالب'),
                            l('Asked the class teacher to check in', 'طلبت من معلم الصف المتابعة'),
                            l('Referred to the school counsellor', 'أحلت إلى المرشد المدرسي'),
                            l('Contacted parent or guardian', 'تواصلت مع ولي الأمر'),
                            l('Reviewed, no action needed', 'تمت المراجعة دون إجراء'),
                          ].map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                        <button type="submit" disabled={p.review === v.now.day}>
                          <Check />
                          {p.review === v.now.day ? l('Recorded today', 'سُجلت اليوم') : l('Record follow-up', 'سجّل المتابعة')}
                        </button>
                      </div>
                      <input
                        name="note"
                        maxLength={280}
                        aria-label={l('Short note (staff only)', 'ملاحظة قصيرة (للطاقم فقط)')}
                        placeholder={l('Short note, staff only. Avoid health details.', 'ملاحظة قصيرة للطاقم فقط، دون تفاصيل صحية.')}
                      />
                    </form>
                  )}
                </div>
              </details>
            ))}
          </div>
          <p className="mw-caption">
            {l(
              admin
                ? 'Students mark work done here and submit in Teams. Statuses clear at midnight; a check-in request stays until you record a follow-up.'
                : 'Students mark work done here and submit in Teams. Statuses clear at midnight; a check-in request stays until the supervisor records a follow-up.',
              'يضع الطلاب علامة الإتمام هنا ويسلّمون في تيمز. تنتهي مشاركة الحالة عند منتصف الليل.',
            )}
          </p>
        </>
      ) : (
        <div className="mw-empty">
          <Users />
          <h3>{l('No students linked yet', 'لا يوجد طلاب مرتبطون بعد')}</h3>
          <p>
            {tab === 'people' && admin
              ? l(
                  'Students will appear here when they join a class.',
                  'سيظهر الطلاب هنا عند انضمامهم إلى صف.',
                )
              : l(
                  'This list shows schoolwork progress and the check-ins students choose to share.',
                  'تعرض القائمة تقدّم الطلاب والحالات التي اختاروا مشاركتها.',
                )}
          </p>
        </div>
      )}
    </section>
  );
}
