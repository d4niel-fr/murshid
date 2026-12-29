'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Download, FileText, Plus, X } from 'lucide-react';
import type { Student } from '@murshid/core/compass';
import { recordedExperience, route } from './decisions';
import { downloadFile, studentCv, type AgentFile } from './documents';

export type Localise = (en: string, ar: string) => string;
export function Panel({
  title,
  close,
  ar,
  children,
}: {
  title: string;
  close: () => void;
  ar: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const prev = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (prev instanceof HTMLElement && prev.isConnected) prev.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <dialog
      className="ma-modal"
      lang={ar ? 'ar' : 'en'}
      dir={ar ? 'rtl' : 'ltr'}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="ma-sheet">
        <div className="ma-sheet-top">
          <strong>{title}</strong>
          <button type="button" className="ma-icon" aria-label={ar ? 'إغلاق' : 'Close'} onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function Studio({
  file,
  ar,
  close,
  save,
}: {
  file: AgentFile;
  ar: boolean;
  close: () => void;
  save: (f: AgentFile) => void;
}) {
  const [doc, update] = useState(file);
  const [downloaded, flag] = useState(false);
  const l: Localise = (a, b) => (ar ? b : a);
  const text = [doc.title, doc.subtitle, ...doc.sections.flatMap((s) => [s.heading, s.body])];
  const blocked = text.some((s) => route(s, ar).kind === 'safety');
  const valid = !!doc.title.trim() && doc.sections.some((s) => s.body.trim()) && !blocked;
  function change(i: number, field: 'body' | 'heading', value: string) {
    update({
      ...doc,
      sections: doc.sections.map((s, index) => (i === index ? { ...s, [field]: value } : s)),
    });
    flag(false);
  }
  return (
    <Panel title={l('Edit document', 'تحرير المستند')} ar={ar} close={close}>
      <div className="ma-page" dir={doc.ar ? 'rtl' : 'ltr'}>
        <input
          aria-label={l('Document title', 'عنوان المستند')}
          maxLength={120}
          value={doc.title}
          onChange={(e) => {
            update({ ...doc, title: e.target.value });
            flag(false);
          }}
        />
        <input
          aria-label={l('Subtitle', 'العنوان الفرعي')}
          maxLength={160}
          value={doc.subtitle}
          onChange={(e) => {
            update({ ...doc, subtitle: e.target.value });
            flag(false);
          }}
        />
        {doc.sections.map((s, i) => (
          <section key={i}>
            <input
              aria-label={l('Heading ', 'العنوان ') + (i + 1)}
              value={s.heading}
              maxLength={170}
              onChange={(e) => change(i, 'heading', e.target.value)}
            />
            <textarea
              rows={Math.min(
                9,
                Math.max(
                  2,
                  s.body.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 59)), 0),
                ),
              )}
              aria-label={l('Section ', 'القسم ') + (i + 1)}
              value={s.body}
              maxLength={2600}
              onChange={(e) => change(i, 'body', e.target.value)}
            />
          </section>
        ))}
      </div>
      <p className="ma-soft" role="status">
        {blocked
          ? l(
              'Remove private or unsafe details before saving.',
              'احذف المعلومات الخاصة أو غير الآمنة قبل الحفظ.',
            )
          : l(
              'Editable in Word. Download a copy before leaving this tab.',
              'قابل للتعديل في وورد. نزّل نسخة قبل مغادرة الصفحة.',
            )}
      </p>
      <div className="ma-row">
        <button
          type="button"
          className="ma-quiet"
          disabled={!valid}
          onClick={() => {
            save(doc);
            close();
          }}
        >
          {l('Save to Files', 'حفظ في الملفات')}
        </button>
        <button
          type="button"
          className="ma-primary"
          disabled={!valid}
          onClick={() => {
            save(doc);
            downloadFile(doc);
            flag(true);
          }}
        >
          {downloaded ? <Check size={16} /> : <Download size={16} />}
          {downloaded ? l('Download again', 'تنزيل مرة أخرى') : l('Download .docx', 'تنزيل ملف وورد')}
        </button>
      </div>
    </Panel>
  );
}
export function CvBuilder({
  v,
  ar,
  close,
  make,
}: {
  v: Student;
  ar: boolean;
  close: () => void;
  make: (doc: AgentFile) => void;
}) {
  const [name, setName] = useState('');
  const [project, setProject] = useState('');
  const [note, setNote] = useState('');
  const [confirmed, confirm] = useState(false);
  const rows = recordedExperience(v, ar);
  const l: Localise = (a, b) => (ar ? b : a);
  const entries = [
    ...rows,
    ...(note.trim() ? [(project.trim() ? project.trim() + '\n' : '') + note.trim()] : []),
  ];
  const invalid = [name, project, note].some((s) => route(s, ar).kind === 'safety');
  return (
    <Panel title={l('Build my CV', 'أنشئ سيرتي الذاتية')} ar={ar} close={close}>
      <p>
        {l(
          'I can organise what you’ve done. Only include projects you took part in and describe your own contribution.',
          'أستطيع تنظيم خبراتك. أضف المشاريع التي شاركت فيها فقط وصِف مساهمتك الشخصية.',
        )}
      </p>
      {rows.map((item, i) => (
        <div key={i} className="ma-entry">
          <FileText size={16} />
          {item}
        </div>
      ))}
      <form
        className="ma-cv"
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmed && !invalid && entries.length) make(studentCv(name, entries, ar));
        }}
      >
        <label>
          {l('Display name or initials', 'الاسم أو الأحرف الأولى')}
          <input
            value={name}
            maxLength={60}
            placeholder={l('Optional', 'اختياري')}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          {l('Project or activity', 'المشروع أو النشاط')}
          <input
            value={project}
            maxLength={100}
            placeholder={l('e.g. Robotics club', 'مثل نادي الروبوتات')}
            onChange={(e) => {
              setProject(e.target.value);
              confirm(false);
            }}
          />
        </label>
        <label>
          {l('What did you contribute?', 'ما الذي ساهمت به؟')}
          <textarea
            rows={3}
            value={note}
            maxLength={650}
            placeholder={l('Describe what you did and what changed.', 'اكتب ما فعلته والنتيجة.')}
            onChange={(e) => {
              setNote(e.target.value);
              confirm(false);
            }}
          />
        </label>
        <label className="ma-consent">
          <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
          {l('I confirm these are my own experiences.', 'أؤكد أن هذه خبراتي الشخصية.')}
        </label>
        {invalid && (
          <p role="alert">
            {l(
              'Leave private information out and use only real experience.',
              'لا تضف معلومات خاصة واستخدم خبراتك الفعلية فقط.',
            )}
          </p>
        )}
        <button className="ma-primary" disabled={!entries.length || invalid || !confirmed}>
          <Plus size={16} />
          {l('Create CV draft', 'إنشاء مسودة السيرة')}
          <ArrowRight size={15} />
        </button>
      </form>
    </Panel>
  );
}
