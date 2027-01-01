import { useState } from 'react';
import { recordedExperience } from '@/components/agent/decisions';
import { student } from '@/components/judges/week';
import { awaiting } from '../../plan';
import { ClayButton, ClayIconButton, ClaySwitch } from '../controls';
import { ClayIcon } from '../icons';
import { ArrowRight, FilePlus2, Files as Folder, PenLine, Trash2 } from '../glyphs';
import { cover, Heading, Privacy, Row, type PageProps } from './Shared';
import { cvDraft, fileList, removeFile, studyPlan, unsafeCv, validate } from './model';
import { Exports, Paper } from './Editor';

export function Create({ l, navigate }: PageProps) {
  return (
    <>
      <Heading title={l('What would you like to make?', 'ماذا تود أن تنشئ؟')} icon="create">
        {l(
          'Start with a draft. Edit it here, print it or take a copy into Word.',
          'ابدأ بمسودة. يمكنك تحريرها هنا أو طباعتها أو تنزيلها بصيغة وورد.',
        )}
      </Heading>
      <div className="lib-layout">
        <section className="lib-feature">
          <ClayIcon name="profile" size={92} />
          <h2>{l('Student CV', 'السيرة الذاتية')}</h2>
          <p>
            {l(
              'Pick one project you’re proud of. What changed because of your work?',
              'اختر مشروعًا تفخر به. ما الذي تغيّر بفضل مساهمتك؟',
            )}
          </p>
          <ClayButton onClick={() => navigate('cv')} icon={<PenLine size={17} />}>
            {l('Build a CV', 'إنشاء سيرة ذاتية')}
          </ClayButton>
        </section>
        <div className="lib-list">
          <Row
            icon="calendar"
            title={l('Study plan', 'خطة المذاكرة')}
            detail={l('Print the study sessions in your week.', 'اطبع جلسات المذاكرة لهذا الأسبوع.')}
            onClick={() => navigate('week-file')}
          />
          <Row
            icon="team"
            title={l('Team brief', 'موجز الفريق')}
            detail={l('Plan the meeting and divide the work.', 'خطّط للاجتماع ووزّع المهام.')}
            onClick={() => navigate('team')}
          />
          <Row
            icon="college"
            title={l('College shortlist', 'قائمة الجامعات')}
            detail={l('Compare UAE degree programmes.', 'قارن برامج البكالوريوس في الإمارات.')}
            onClick={() => navigate('college')}
          />
          <Row
            icon="opportunities"
            title={l('Competition checklist', 'قائمة المسابقة')}
            detail={l('Collect the rules, dates and next steps.', 'اجمع الشروط والمواعيد والخطوات التالية.')}
            onClick={() => navigate('opportunities')}
          />
        </div>
      </div>
      <div className="lib-actions lib-end">
        <ClayButton compact tone="secondary" icon={<Folder size={16} />} onClick={() => navigate('files')}>
          {l('Open Files', 'فتح ملفاتي')}
        </ClayButton>
      </div>
    </>
  );
}

export function Files({ l, navigate, edit }: PageProps) {
  const [deleting, ask] = useState<number>();
  const files = fileList();
  return (
    <>
      <Heading title={l('Your drafts', 'مسوداتك')} icon="files">
        {l(
          'Download a copy before you reload, close the tab or start over.',
          'نزّل نسخة قبل إعادة تحميل الصفحة أو إغلاقها أو البدء من جديد.',
        )}
      </Heading>
      {files.length ? (
        <>
          <div className="lib-list">
            {files.map(({ id, doc }) => (
              <div className="lib-file" key={id}>
                <Row
                  icon={cover[doc.kind]}
                  title={doc.title}
                  detail={doc.subtitle}
                  onClick={() => edit(doc, id)}
                />
                {deleting === id ? (
                  <div className="lib-actions">
                    <span>{l('Delete this draft?', 'حذف هذه المسودة؟')}</span>
                    <ClayButton compact tone="secondary" onClick={() => ask(undefined)}>
                      {l('Keep', 'احتفاظ')}
                    </ClayButton>
                    <ClayButton
                      compact
                      tone="danger"
                      onClick={() => {
                        removeFile(id);
                        ask(undefined);
                      }}
                    >
                      {l('Delete', 'حذف')}
                    </ClayButton>
                  </div>
                ) : (
                  <ClayIconButton
                    compact
                    tone="quiet"
                    aria-label={l('Delete ', 'حذف ') + doc.title}
                    onClick={() => ask(id)}
                  >
                    <Trash2 size={18} />
                  </ClayIconButton>
                )}
              </div>
            ))}
          </div>
          <div className="lib-actions lib-end">
            <ClayButton onClick={() => navigate('create')} icon={<FilePlus2 size={17} />}>
              {l('Create a document', 'إنشاء مستند')}
            </ClayButton>
          </div>
        </>
      ) : (
        <section className="lib-empty">
          <ClayIcon name="create" size={68} />
          <h2>{l('Your first page awaits', 'ابدأ صفحتك الأولى')}</h2>
          <p>
            {l(
              'Choose “Save to Files” in the editor to keep a draft here.',
              'اختر «حفظ في الملفات» في المحرر لتحتفظ بمسودتك هنا.',
            )}
          </p>
          <ClayButton onClick={() => navigate('create')} icon={<FilePlus2 size={17} />}>
            {l('Create a document', 'إنشاء مستند')}
          </ClayButton>
        </section>
      )}
    </>
  );
}

export function Cv({ ar, l, week, edit }: PageProps) {
  const history = recordedExperience(student(week), ar);
  const [input, set] = useState({ name: '', project: '', note: '' });
  const [confirmed, confirm] = useState(false);
  const unsafe = unsafeCv(input, ar);
  const draft = cvDraft(input, history, confirmed, ar);
  function change(key: keyof typeof input, value: string) {
    set({ ...input, [key]: value });
    if (key !== 'name') confirm(false);
  }
  return (
    <>
      <Heading title={l('Tell your story', 'اكتب قصتك')} icon="profile">
        {l(
          'Start with one real contribution. You can add more sections in the editor.',
          'ابدأ بمساهمة حقيقية واحدة. يمكنك إضافة أقسام أخرى في المحرر.',
        )}
      </Heading>
      <form
        className="lib-layout lib-form"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft) edit(draft);
        }}
      >
        <div className="lib-fields">
          <label>
            {l('Display name or initials', 'الاسم أو الأحرف الأولى')}
            <input
              value={input.name}
              maxLength={60}
              placeholder={l('Optional', 'اختياري')}
              onChange={(e) => change('name', e.target.value)}
            />
          </label>
          {history.map((s, i) => (
            <p key={i} className="lib-history" dir="auto">
              {s}
            </p>
          ))}
          <label>
            {l('Project or activity', 'المشروع أو النشاط')}
            <input
              value={input.project}
              maxLength={100}
              placeholder={l('e.g. Robotics club', 'مثل نادي الروبوتات')}
              onChange={(e) => change('project', e.target.value)}
            />
          </label>
          <label>
            {l('What did you contribute?', 'ما الذي ساهمت به؟')}
            <textarea
              rows={4}
              value={input.note}
              maxLength={650}
              placeholder={l('I worked on…', 'عملت على…')}
              onChange={(e) => change('note', e.target.value)}
            />
          </label>
          <label className="lib-check">
            <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
            {l('I confirm these are my own experiences.', 'أؤكد أن هذه خبراتي الشخصية.')}
          </label>
          {unsafe && (
            <p role="alert">
              {l(
                'Remove sensitive details and use only real experience.',
                'احذف البيانات الحساسة واكتفِ بخبراتك الفعلية.',
              )}
            </p>
          )}
          <ClayButton type="submit" disabled={!draft} icon={<ArrowRight className="next" size={17} />}>
            {l('Create CV draft', 'إنشاء مسودة السيرة')}
          </ClayButton>
        </div>
        <aside className="lib-note">
          <ClayIcon name="create" size={48} />
          <h2>{l('A detail to include', 'تفصيل يستحق الذكر')}</h2>
          <p>
            {l(
              'What was hard at first? Describe one thing you tried and how you knew it helped.',
              'ما الصعوبة التي واجهتها؟ صِف خطوة جرّبتها وكيف عرفت أنها أفادتك.',
            )}
          </p>
          <Privacy>
            {l('Leave out contact details and classmates’ names.', 'تجنّب بيانات التواصل وأسماء زملائك.')}
          </Privacy>
        </aside>
      </form>
    </>
  );
}

export function WeekFile({ ar, l, week, offer, navigate, edit }: PageProps) {
  const saved = studyPlan(week, ar);
  const suggested = offer && studyPlan(week, ar, offer);
  const [include, toggle] = useState(!saved && !!suggested);
  const preview = !!suggested && include;
  const doc = preview ? suggested : saved;
  const label = l('Include proposed times', 'تضمين الأوقات المقترحة');
  return (
    <>
      <Heading icon="calendar" title={l('A week on paper', 'أسبوعك على الورق')}>
        {l(
          'A printable copy of your study sessions. Personal appointments stay off the page.',
          'نسخة للطباعة من جلسات المذاكرة دون مواعيدك الخاصة.',
        )}
      </Heading>
      {suggested && (
        <div className="lib-toggles">
          <span>
            <strong>{label}</strong>
            <small>{l('Your saved calendar stays as it is.', 'يبقى تقويمك المحفوظ كما هو.')}</small>
          </span>
          <ClaySwitch label={label} checked={preview} onCheckedChange={toggle} />
        </div>
      )}
      {doc ? (
        <>
          <Paper doc={doc} />
          <div className="lib-actions lib-end">
            <ClayButton compact icon={<PenLine size={16} />} onClick={() => edit(doc)}>
              {l('Edit a copy', 'تعديل نسخة')}
            </ClayButton>
            <Exports doc={doc} l={l} />
          </div>
          {validate(doc) && (
            <p role="alert">
              {l(
                'Edit the copy to remove sensitive details first.',
                'عدّل النسخة لإزالة أي معلومات حساسة أولًا.',
              )}
            </p>
          )}
        </>
      ) : (
        <div className="lib-empty">
          <ClayIcon name="tasks" size={60} />
          <h2>{l('No saved sessions yet', 'لا جلسات محفوظة بعد')}</h2>
          <p>{l('Plan a task first to see your study times here.', 'خطّط لمهمة لتظهر أوقات مذاكرتك هنا.')}</p>
          {awaiting(week) ? (
            <ClayButton onClick={() => navigate('school')}>
              {l('Review schoolwork', 'مراجعة العمل المدرسي')}
            </ClayButton>
          ) : (
            <ClayButton onClick={() => navigate('assignments')}>{l('Open tasks', 'فتح المهام')}</ClayButton>
          )}
        </div>
      )}
    </>
  );
}
