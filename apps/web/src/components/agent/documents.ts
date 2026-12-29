import { strToU8, zipSync } from 'fflate';
import { clock, type Listing, type Student } from '@murshid/core/compass';
import { dateLabel, route, suggestion, type Course, type DocKind, type teamWork } from './decisions';

export type AgentFile = {
  kind: DocKind;
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
  ar: boolean;
};
export function schoolList(items: Course[], ar: boolean): AgentFile {
  if (!items.length) throw Error('Empty shortlist');
  return {
    kind: 'colleges',
    ar,
    title: ar ? 'قائمة الجامعات' : 'University shortlist',
    subtitle: ar ? 'برامج البكالوريوس في الإمارات' : 'Undergraduate programmes in the UAE',
    sections: [
      ...items.map((x) => ({ heading: x.school + ' · ' + x.city, body: x.name + '\n' + x.url })),
      {
        heading: ar ? 'قبل التقديم' : 'Before applying',
        body: ar
          ? 'راجع متطلبات القبول والرسوم والمنح والمواعيد مع كل جامعة.'
          : 'Check each university’s current entry requirements, tuition, scholarships and dates. This shortlist does not predict admission.',
      },
    ],
  };
}
export function studentCv(name: string, contributions: string[], ar: boolean): AgentFile {
  const items = contributions.map((x) => x.trim()).filter(Boolean);
  if (!items.length || items.some((x) => route(x, ar).kind === 'safety'))
    throw Error('Add a real contribution');
  return {
    kind: 'cv',
    title: name.trim() || (ar ? 'السيرة الذاتية' : 'Student CV'),
    subtitle: ar ? 'مشاريع وأنشطة' : 'Projects and activities',
    ar,
    sections: items.map((t) => {
      const [first, ...rest] = t.split('\n');
      return {
        heading: rest.length ? first : ar ? 'مساهمة' : 'Contribution',
        body: rest.length ? rest.join('\n') : first,
      };
    }),
  };
}
export function handover(work: ReturnType<typeof teamWork>[number] | undefined, ar: boolean): AgentFile {
  const l = (en: string, a: string) => (ar ? a : en);
  return {
    kind: 'team',
    ar,
    title: work?.title || l('Team project', 'مشروع الفريق'),
    subtitle: work
      ? work.subject + ' · ' + dateLabel(work.due, ar) + ' · ' + clock(work.by)
      : l('Team brief', 'موجز الفريق'),
    sections: [
      {
        heading: l('Next meeting', 'الاجتماع المقبل'),
        body: l(
          'Confirm the goal, decide who owns each step and agree on a review time.',
          'حدّدوا الهدف ومسؤولية كل عضو وموعد المراجعة.',
        ),
      },
      {
        heading: l('Responsibilities', 'المسؤوليات'),
        body: l(
          'Research — to assign\nCoordination — to assign\nFinal review — to assign',
          'البحث — لم يُحدد\nالتنسيق — لم يُحدد\nالمراجعة — لم يُحدد',
        ),
      },
      {
        heading: l('Handoff', 'التسليم'),
        body: work
          ? l(
              'Check each section together before ' +
                dateLabel(work.due, false) +
                '. Flag any blockers at the next meeting.',
              'راجعوا كل قسم قبل ' + dateLabel(work.due, true) + ' وناقشوا أي عقبات في الاجتماع المقبل.',
            )
          : l(
              'Confirm the due date and where the team will collect its work.',
              'حدّدوا موعد التسليم ومكان جمع الأعمال.',
            ),
      },
    ],
  };
}
export function competitionBrief(x: Listing, ar: boolean): AgentFile {
  return {
    kind: 'competition',
    ar,
    title: (ar && x.titleAr) || x.title,
    subtitle: x.publisher || x.place,
    sections: [
      { heading: ar ? 'التفاصيل' : 'What to check', body: (ar && x.detailsAr) || x.details },
      {
        heading: ar ? 'التقديم' : 'Entry',
        body:
          (x.deadline
            ? dateLabel(x.deadline, ar) + (x.cutoff != null ? ' · ' + clock(x.cutoff) + ' GST' : '')
            : ar
              ? 'تأكد من الموعد لدى المنظّم'
              : 'Confirm the deadline with the organiser') + (x.url ? '\n' + x.url : ''),
      },
      {
        heading: ar ? 'خطواتي التالية' : 'My next steps',
        body: ar
          ? 'راجع الشروط والعمر والتكلفة مع شخص بالغ. أكّد توفر فريق إذا لزم الأمر وخصّص وقتًا للتحضير.'
          : 'Check eligibility and costs with an adult. Confirm any team requirements. Reserve preparation time and review the entry yourself.',
      },
    ],
  };
}
export function weekFile(v: Student, ar: boolean): AgentFile {
  const plan = suggestion(v, ar).plan;
  const sections = Array.from(new Set(plan.blocks.map((b) => b.date))).map((date) => ({
    heading: dateLabel(date, ar),
    body: plan.blocks
      .filter((b) => b.date === date)
      .map((b) => clock(b.at) + ' – ' + clock(b.end) + '   ' + b.task.title)
      .join('\n'),
  }));
  if (plan.conflicts.length)
    sections.push({
      heading: ar ? 'تحتاج مراجعة' : 'Needs review',
      body: plan.conflicts.map((c) => c.task.title + ' · ' + c.minutes + (ar ? ' دقيقة' : ' min')).join('\n'),
    });
  if (!sections.length) throw Error('Plan is empty');
  return {
    kind: 'week',
    ar,
    title: ar ? 'خطتي الدراسية' : 'My study plan',
    subtitle: dateLabel(v.now.day, ar) + ' · Dubai',
    sections,
  };
}

// Escape untrusted text in every part. No macros, external templates, image requests or active links.
const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function makeDocx(doc: AgentFile) {
  const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const paragraph = (value: string, size: number, colour: string, bold = false, space = 0, keep = false) => {
    const rtl = doc.ar && !value.startsWith('https://');
    return (
      '<w:p><w:pPr>' +
      (keep ? '<w:keepNext/>' : '') +
      (rtl ? '<w:bidi/>' : '') +
      '<w:spacing w:before="' +
      space +
      '" w:after="80" w:line="300" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:cs="Arial"/>' +
      (bold ? '<w:b/><w:bCs/>' : '') +
      '<w:color w:val="' +
      colour +
      '"/><w:sz w:val="' +
      size +
      '"/><w:szCs w:val="' +
      size +
      '"/>' +
      (rtl ? '<w:rtl/>' : '') +
      '</w:rPr><w:t xml:space="preserve">' +
      xml(value) +
      '</w:t></w:r></w:p>'
    );
  };
  const body =
    paragraph(doc.title, 46, '211D2E', true, 0, true) +
    paragraph(doc.subtitle, 24, '5D506C', false, 0, true) +
    doc.sections
      .map(
        (s) =>
          paragraph(s.heading, 26, '503AA5', true, 230, true) +
          s.body
            .split('\n')
            .map((row) =>
              row.startsWith('https://') ? paragraph(row, 18, '33549E') : paragraph(row, 23, '262433'),
            )
            .join(''),
      )
      .join('');
  return zipSync({
    '[Content_Types].xml': strToU8(
      header +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      header +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    'word/document.xml': strToU8(
      header +
        '<w:document xmlns:w="' +
        ns +
        '"><w:body>' +
        body +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1250" w:bottom="1200" w:left="1200" w:right="1200" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>',
    ),
  });
}
export function downloadFile(doc: AgentFile) {
  const bytes = new Uint8Array(makeDocx(doc));
  const url = URL.createObjectURL(
    new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Murshid-' + doc.kind + '.docx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
