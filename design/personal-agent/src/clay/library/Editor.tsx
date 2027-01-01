import { useEffect, useRef, useState } from 'react';
import { downloadFile, type AgentFile } from '@/components/agent/documents';
import { ClayButton, ClayIconButton } from '../controls';
import { Check, Download, Eye, Files, FileText, PenLine, Plus, Trash2, X } from '../glyphs';
import type { Locale } from '../places';
import { saveFile, validate } from './model';

type L = Locale['l'];

function explanation(doc: AgentFile, l: L) {
  switch (validate(doc)) {
    case 'safety':
      return l(
        'Remove sensitive or unsafe details before saving.',
        'احذف البيانات الحساسة أو غير الآمنة قبل الحفظ.',
      );
    case 'empty':
      return l('Give the document a title and fill in each section.', 'أضف عنوانًا للمستند ونصًا لكل قسم.');
  }
}

// Print only this snapshot. The surrounding chat, other drafts and form controls stay private.
// textContent also keeps pasted markup inert in the print view.
function printFile(doc: AgentFile) {
  if (validate(doc)) return;
  document.querySelector('body > .lib-print')?.remove();
  const output = document.createElement('article');
  output.dir = doc.ar ? 'rtl' : 'ltr';
  output.lang = doc.ar ? 'ar' : 'en';
  output.className = 'lib-print';
  const addLine = (tag: string, text: string) => {
    const line = document.createElement(tag);
    line.textContent = text;
    output.appendChild(line);
  };
  addLine('h1', doc.title);
  addLine('p', doc.subtitle);
  doc.sections.forEach((s) => {
    addLine('h2', s.heading);
    addLine('p', s.body);
  });
  document.body.appendChild(output);
  window.addEventListener('afterprint', () => output.remove(), { once: true });
  window.print();
}

export function Exports({ doc, l, disabled = false }: { doc: AgentFile; l: L; disabled?: boolean }) {
  const [failed, setFailed] = useState(false);
  const locked = disabled || !!validate(doc);
  function run(action: (file: AgentFile) => void) {
    if (locked) return;
    try {
      action(doc);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <ClayButton
        tone="secondary"
        compact
        disabled={locked}
        icon={<Download size={16} />}
        onClick={() => run(downloadFile)}
      >
        {l('Download .docx', 'تنزيل وورد')}
      </ClayButton>
      <ClayButton
        tone="quiet"
        compact
        disabled={locked}
        icon={<FileText size={16} />}
        onClick={() => run(printFile)}
      >
        {l('Print', 'طباعة')}
      </ClayButton>
      {failed && (
        <p role="alert">{l('Export failed. Try the other format.', 'تعذّر التصدير. جرّب التنسيق الآخر.')}</p>
      )}
    </>
  );
}

export function Paper({ doc }: { doc: AgentFile }) {
  return (
    <article className="lib-sheet" dir={doc.ar ? 'rtl' : 'ltr'} lang={doc.ar ? 'ar' : 'en'}>
      <h2>{doc.title}</h2>
      <p>{doc.subtitle}</p>
      {doc.sections.map((s, i) => (
        <section key={i}>
          <h3>{s.heading}</h3>
          {s.body.split('\n').map((row, n) => {
            const slot = doc.kind === 'week' && /^(\d\d:\d\d – \d\d:\d\d)\s+(.+)/.exec(row);
            return slot ? (
              <div className="lib-slot" key={n}>
                <bdi dir="ltr">{slot[1]}</bdi>
                <span>{slot[2]}</span>
              </div>
            ) : (
              <p key={n} dir="auto">
                {row || '\u00a0'}
              </p>
            );
          })}
        </section>
      ))}
    </article>
  );
}

type EditorProps = { doc: AgentFile; id?: number; l: L; close: () => void; showFiles: () => void };
export function Editor({ doc: initial, id, l, close, showFiles }: EditorProps) {
  const [doc, set] = useState(initial);
  const [preview, setPreview] = useState(false);
  const [discard, askDiscard] = useState(false);
  const [confirmed, confirm] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = l('Edit document', 'تحرير المستند');
  const issue = explanation(doc, l);
  const dirty = doc !== initial;
  const valid = !issue && confirmed;
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  function requestClose() {
    if (discard) askDiscard(false);
    else if (dirty) askDiscard(true);
    else close();
  }
  function revise(change: Partial<AgentFile>) {
    set({ ...doc, ...change });
    if (doc.kind === 'cv' && change.sections) confirm(false);
    askDiscard(false);
  }
  function section(i: number, change: Partial<AgentFile['sections'][number]>) {
    revise({ sections: doc.sections.map((s, j) => (j === i ? { ...s, ...change } : s)) });
  }
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="lib-dialog"
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
    >
      <div className="lib-dialog-inner">
        <header className="lib-toolbar">
          <strong>{title}</strong>
          <ClayButton
            tone="quiet"
            compact
            onClick={() => setPreview(!preview)}
            icon={preview ? <PenLine size={16} /> : <Eye size={16} />}
          >
            {preview ? l('Edit', 'تعديل') : l('Preview', 'معاينة')}
          </ClayButton>
          <ClayIconButton compact tone="quiet" aria-label={l('Close', 'إغلاق')} onClick={requestClose}>
            <X size={18} />
          </ClayIconButton>
        </header>
        <div className="lib-editor-scroll">
          {preview ? (
            <Paper doc={doc} />
          ) : (
            <div className="lib-sheet lib-edit" dir={doc.ar ? 'rtl' : 'ltr'}>
              <input
                aria-label={l('Document title', 'عنوان المستند')}
                maxLength={120}
                value={doc.title}
                onChange={(e) => revise({ title: e.target.value })}
              />
              <input
                aria-label={l('Subtitle', 'العنوان الفرعي')}
                maxLength={160}
                value={doc.subtitle}
                placeholder={l('Subtitle', 'العنوان الفرعي')}
                onChange={(e) => revise({ subtitle: e.target.value })}
              />
              {doc.sections.map((s, i) => (
                <section key={i}>
                  <div className="lib-line">
                    <input
                      aria-label={l('Heading ', 'العنوان ') + (i + 1)}
                      placeholder={l('Heading', 'العنوان')}
                      maxLength={170}
                      value={s.heading}
                      onChange={(e) => section(i, { heading: e.target.value })}
                    />
                    {doc.sections.length > 1 && (
                      <ClayIconButton
                        compact
                        tone="quiet"
                        aria-label={l('Remove section ', 'حذف القسم ') + (i + 1)}
                        onClick={() => revise({ sections: doc.sections.filter((_, n) => n !== i) })}
                      >
                        <Trash2 size={17} />
                      </ClayIconButton>
                    )}
                  </div>
                  <textarea
                    aria-label={l('Section ', 'القسم ') + (i + 1)}
                    value={s.body}
                    maxLength={2600}
                    rows={Math.max(3, Math.min(9, s.body.split('\n').length + Math.ceil(s.body.length / 54)))}
                    onChange={(e) => section(i, { body: e.target.value })}
                  />
                </section>
              ))}
              <ClayButton
                tone="secondary"
                compact
                icon={<Plus size={16} />}
                onClick={() => {
                  revise({ sections: [...doc.sections, { heading: '', body: '' }] });
                  requestAnimationFrame(() =>
                    dialog.current?.querySelector<HTMLInputElement>('section:last-of-type input')?.focus(),
                  );
                }}
              >
                {l('Add section', 'إضافة قسم')}
              </ClayButton>
            </div>
          )}
        </div>
        <footer className="lib-editor-foot">
          {discard ? (
            <>
              <p role="alert">{l('Discard your unsaved edits?', 'هل تريد تجاهل تعديلاتك غير المحفوظة؟')}</p>
              <div className="lib-actions">
                <ClayButton compact tone="secondary" onClick={() => askDiscard(false)}>
                  {l('Keep editing', 'متابعة التحرير')}
                </ClayButton>
                <ClayButton compact tone="danger" onClick={close}>
                  {l('Discard', 'تجاهل')}
                </ClayButton>
              </div>
            </>
          ) : (
            <>
              {doc.kind === 'cv' && doc.sections !== initial.sections && (
                <label className="lib-check">
                  <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
                  {l('I confirm these are my own experiences.', 'أؤكد أن هذه خبراتي الشخصية.')}
                </label>
              )}
              <p role="status">
                {issue ||
                  l(
                    'Files stay here until you reload or start over.',
                    'تبقى الملفات هنا حتى تعيد تحميل الصفحة أو تبدأ من جديد.',
                  )}
              </p>
              <div className="lib-actions">
                <ClayButton
                  compact
                  disabled={!valid}
                  icon={id ? <Check size={16} /> : <Files size={16} />}
                  onClick={() => {
                    if (valid && saveFile(doc, id)) showFiles();
                  }}
                >
                  {id ? l('Save changes', 'حفظ التعديلات') : l('Save to Files', 'حفظ في الملفات')}
                </ClayButton>
                <Exports doc={doc} l={l} disabled={!confirmed} />
              </div>
            </>
          )}
        </footer>
      </div>
    </dialog>
  );
}
