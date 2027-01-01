import { useState } from 'react';
import type { Topic } from '@murshid/core/compass';
import { dateLabel, shortlist } from '@/components/agent/decisions';
import { competitionBrief, schoolList } from '@/components/agent/documents';
import { time } from '../../plan';
import { ClayButton } from '../controls';
import { ChevronDown, FilePlus2, Files } from '../glyphs';
import { Choices, Heading, Source, type PageProps } from './Shared';
import { listings } from './model';

export function College({ ar, l, edit }: PageProps) {
  const [subject, pick] = useState('');
  const [city, move] = useState('');
  const [omit, exclude] = useState<string[]>([]);
  const cities = [
    ['', l('All cities', 'كل المدن')],
    ['Dubai', l('Dubai', 'دبي')],
    ['Abu Dhabi', l('Abu Dhabi', 'أبوظبي')],
    ['Sharjah', l('Sharjah', 'الشارقة')],
  ];
  const matches = shortlist(subject + ' ' + city);
  const selected = matches.filter((x) => !omit.includes(x.url));
  return (
    <>
      <Heading icon="college" title={l('Your university shortlist', 'قائمة جامعاتك')}>
        {l(
          'Choose a subject and city, then keep the UAE programmes you want to compare.',
          'اختر التخصّص والمدينة ثم حدّد برامج البكالوريوس الإماراتية التي تريد مقارنتها.',
        )}
      </Heading>
      <div className="lib-filter">
        <Choices
          options={[
            ['', l('All subjects', 'كل التخصصات')],
            ['AI', l('AI', 'ذكاء اصطناعي')],
            ['Computing', l('Computing', 'حوسبة')],
            ['Engineering', l('Engineering', 'هندسة')],
            ['Business', l('Business', 'أعمال')],
            ['Architecture', l('Architecture', 'عمارة')],
          ]}
          selected={subject}
          choose={pick}
          label={l('Subject', 'التخصص')}
        />
        <select aria-label={l('City', 'المدينة')} value={city} onChange={(e) => move(e.target.value)}>
          {cities.map(([id, name]) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="lib-sheet lib-courses">
        <div className="lib-toggles">
          <strong role="status">
            {l(
              selected.length + ' of ' + matches.length + ' selected',
              'اخترت ' + selected.length + ' من ' + matches.length,
            )}
          </strong>
          {!!matches.length && (
            <button
              className="lib-link"
              onClick={() => {
                const others = omit.filter((url) => !matches.some((x) => x.url === url));
                exclude(
                  selected.length === matches.length ? [...others, ...matches.map((x) => x.url)] : others,
                );
              }}
            >
              {selected.length === matches.length
                ? l('Clear selection', 'إلغاء التحديد')
                : l('Select all', 'تحديد الكل')}
            </button>
          )}
        </div>
        {matches.map((x) => (
          <div key={x.url} className="lib-course">
            <label className="lib-check">
              <input
                type="checkbox"
                checked={!omit.includes(x.url)}
                onChange={(e) =>
                  exclude(e.target.checked ? omit.filter((url) => url !== x.url) : [...omit, x.url])
                }
              />
              <span>
                <strong dir="auto">{x.school}</strong>
                <small>
                  <bdi>{x.name}</bdi> · {cities.find(([value]) => value === x.city)?.[1]}
                </small>
              </span>
            </label>
            <Source href={x.url} label={l('Programme at ', 'البرنامج في ') + x.school + ' · ' + x.name} />
          </div>
        ))}
        {!matches.length && (
          <p className="lib-message">
            {l(
              'No match in this list. Try a different city or subject.',
              'لا تطابق في هذه القائمة. جرّب مدينة أو تخصّصًا آخر.',
            )}
          </p>
        )}
        <div className="lib-actions">
          <ClayButton
            disabled={!selected.length}
            icon={<Files size={17} />}
            onClick={() => edit(schoolList(selected, ar))}
          >
            {l('Create shortlist', 'إنشاء القائمة')}
          </ClayButton>
          <small>
            {l('Includes only selected programmes shown above.', 'تشمل البرامج المحدّدة الظاهرة أعلاه فقط.')}
          </small>
        </div>
      </div>
      <p className="lib-caption">
        {l(
          'Based on eight reviewed programmes. Check fees and deadlines with each university.',
          'من ثمانية برامج جرت مراجعتها. تحقّق من الرسوم والمواعيد مع كل جامعة.',
        )}
      </p>
    </>
  );
}

export function Opportunities({ ar, l, week, edit }: PageProps) {
  const [topic, pick] = useState('');
  const [choice, open] = useState<string>();
  const all = listings(week);
  const labels: Record<Topic, string> = {
    hackathon: l('Coding', 'برمجة'),
    science: l('Science', 'علوم'),
    business: l('Business', 'أعمال'),
    creative: l('Creative', 'إبداع'),
    mun: l('Model UN', 'محاكاة الأمم المتحدة'),
    sports: l('Sport', 'رياضة'),
    basketball: l('Basketball', 'كرة السلة'),
    service: l('Volunteering', 'تطوع'),
  };
  const topics = Object.entries(labels).filter(([key]) => all.some(({ item }) => item.topic === key));
  const matches = all.filter(({ item }) => !topic || item.topic === topic);
  return (
    <>
      <Heading title={l('Find your next project', 'اكتشف مشروعك المقبل')} icon="opportunities">
        {l(
          'Browse the sample week’s listings. Check dates and entry rules with the organiser.',
          'استكشف فرص الأسبوع التجريبي وتحقّق من المواعيد وشروط المشاركة لدى المنظّم.',
        )}
      </Heading>
      <Choices
        options={[['', l('All', 'الكل')], ...topics]}
        selected={topic}
        choose={(value) => {
          pick(value);
          open(undefined);
        }}
        label={l('Interest', 'الاهتمام')}
      />
      <div className="lib-events">
        {matches.map(({ item, conflict, byGoal, byInterest }, i) => {
          const active = choice === undefined ? i === 0 : choice === item.id;
          const due = item.deadline
            ? l('Apply by ', 'آخر موعد ') +
              dateLabel(item.deadline, ar) +
              (item.cutoff == null ? '' : ' · ' + time(item.cutoff, ar) + l(' Dubai', ' بتوقيت دبي'))
            : l('Check dates', 'تحقّق من المواعيد');
          return (
            <section key={item.id} data-active={active}>
              <button
                className="lib-event"
                aria-expanded={active}
                onClick={() => open(active ? '' : item.id)}
              >
                <span className="lib-number" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>
                  <strong>{(ar && item.titleAr) || item.title}</strong>
                  <small>
                    {(ar && item.placeAr) || item.place} · {due}
                  </small>
                  {conflict ? (
                    <em>{l('Calendar conflict', 'تعارض في التقويم')}</em>
                  ) : (
                    (byGoal || byInterest) && <em>{l('Matches your interests', 'يناسب اهتماماتك')}</em>
                  )}
                </span>
                <ChevronDown size={18} />
              </button>
              {active && (
                <div className="lib-more">
                  <p>{(ar && item.detailsAr) || item.details}</p>
                  <div className="lib-actions">
                    <ClayButton
                      compact
                      icon={<FilePlus2 size={16} />}
                      onClick={() => edit(competitionBrief(item, ar))}
                    >
                      {l('Make checklist', 'إنشاء قائمة')}
                    </ClayButton>
                    <Source
                      href={item.url}
                      label={l('Check with ', 'تحقق لدى ') + (item.publisher || item.title)}
                    >
                      {l('Organiser', 'المنظّم')}
                    </Source>
                  </div>
                </div>
              )}
            </section>
          );
        })}
        {!matches.length && (
          <p role="status">
            {l('No matching listings in the sample week.', 'لا فرص مطابقة في الأسبوع التجريبي.')}
          </p>
        )}
      </div>
    </>
  );
}
