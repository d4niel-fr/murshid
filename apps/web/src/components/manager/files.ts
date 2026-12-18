import { dayKey, pretty, time, type Schedule, type Work } from './plan';

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const clean = (v: string) =>
  v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[;,]/g, '\\$&').replace(/\r/g, '');
const compact = (date: string, n: number) => date.replaceAll('-', '') + 'T' + time(n).replace(':', '') + '00';
export function calendar(plan: Schedule, work: Work[], place: string) {
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const events = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Murshid//Plan//EN', 'CALSCALE:GREGORIAN'];
  const add = (id: string, title: string, start: string, end?: string, where = '') => {
    events.push('BEGIN:VEVENT', 'UID:' + id + '@murshid', 'DTSTAMP:' + now, 'SUMMARY:' + clean(title));
    if (end) events.push('DTSTART:' + start, 'DTEND:' + end);
    else events.push('DTSTART;VALUE=DATE:' + start.replaceAll('-', ''));
    if (where) events.push('LOCATION:' + clean(where));
    events.push('END:VEVENT');
  };
  if (plan.blocks.length)
    for (const [n, b] of plan.blocks.entries())
      add(b.task.id + '-' + n, b.task.title, compact(b.date, b.at), compact(b.date, b.end), place);
  for (const b of plan.closed)
    add('protected-' + b.date + '-' + b.at, b.title, compact(b.date, b.at), compact(b.date, b.end));
  for (const t of work.filter((w) => !w.done && !w.handin)) add(t.id, t.title, t.date);
  events.push('END:VCALENDAR');
  const lines = events.map((s) => {
    let result = '',
      len = 0;
    for (const c of s) {
      const n = new TextEncoder().encode(c).length;
      if (len + n > 74) {
        result += '\r\n ';
        len = 1;
      }
      result += c;
      len += n;
    }
    return result;
  });
  save(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' }), 'Murshid.ics');
}

async function documentRows(ar: boolean, cv?: { name: string; intro: string }) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle(cv ? 'Murshid · CV' : 'Murshid · ' + dayKey());
  doc.setCreator('Murshid');
  const bold = await doc.embedFont(StandardFonts.HelveticaBold),
    regular = await doc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.1, 0.13, 0.22),
    muted = rgb(0.32, 0.36, 0.43);
  const l = (en: string, arabic: string) => (ar ? arabic : en);
  let page = doc.addPage([595, 842]),
    y = 740;
  // Use the browser's shaping engine for non-Latin lines, including Arabic glyph connections.
  async function write(value: string, top: number, size: number, strong = false, width = 493, x = 51) {
    const font = strong ? bold : regular;
    const str = value.replace(/\s+/g, ' ').trim();
    try {
      const w = font.widthOfTextAtSize(str, size);
      if (w > width) throw Error('wrap');
      page.drawText(str, { x: ar ? 595 - x - w : x, y: top, font, size, color: strong ? ink : muted });
      return size + 6;
    } catch {
      // Keep wrapped Latin experience descriptions selectable in the PDF.
      if (cv && /^[\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018-\u201d\u2022]+$/.test(str)) {
        const lines: string[] = [];
        let buffer = '';
        for (const word of str.split(' ')) {
          if (buffer && font.widthOfTextAtSize(buffer + ' ' + word, size) > width) {
            lines.push(buffer);
            buffer = '';
          }
          if (buffer) buffer += ' ';
          for (const ch of word) {
            if (buffer && font.widthOfTextAtSize(buffer + ch, size) > width) {
              lines.push(buffer);
              buffer = '';
            }
            buffer += ch;
          }
        }
        if (buffer) lines.push(buffer);
        lines.forEach((line, i) => {
          const w = font.widthOfTextAtSize(line, size);
          page.drawText(line, {
            x: ar ? 595 - x - w : x,
            y: top - i * (size + 6),
            font,
            size,
            color: strong ? ink : muted,
          });
        });
        return lines.length * (size + 6);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width * 3;
      canvas.height = 1200;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(3, 3);
      ctx.font = (strong ? 'bold ' : '') + size + 'px "Readex Pro Variable", Arial, sans-serif';
      ctx.fillStyle = strong ? '#192034' : '#515c6e';
      ctx.direction = ar ? 'rtl' : 'ltr';
      ctx.textAlign = ar ? 'right' : 'left';
      let line = '',
        height = 0;
      function flush() {
        ctx.fillText(line, ar ? width : 0, height + size);
        line = '';
        height += size + 7;
      }
      for (const word of str.split(' ')) {
        if (ctx.measureText(line + word).width > width && line) flush();
        for (const ch of word) {
          if (ctx.measureText(line + ch).width > width) flush();
          line += ch;
        }
        line += ' ';
      }
      flush();
      const small = document.createElement('canvas');
      small.width = canvas.width;
      small.height = height * 3;
      small.getContext('2d')!.drawImage(canvas, 0, 0);
      const img = await doc.embedPng(small.toDataURL('image/png'));
      page.drawImage(img, { x, y: top + size - height, width, height });
      return height;
    }
  }
  async function header() {
    if (cv) {
      const first = doc.getPageCount() === 1;
      page.drawRectangle({ x: 0, y: 833, width: 595, height: 9, color: rgb(0.19, 0.43, 0.8) });
      page.drawText('Murshid      /      ' + doc.getPageCount(), {
        x: ar ? 51 : 482,
        y: 31,
        font: regular,
        size: 9,
        color: muted,
      });
      const name = cv.name || l('Activities & experience', 'الأنشطة والخبرات');
      y = first ? 769 : 786;
      y -= await write(name, y, first ? 28 : 17, true);
      if (first && cv.intro) y -= 4 + (await write(cv.intro, y - 4, 12));
      y -= 16;
      if (cv.name) y -= await write(l('Activities & experience', 'الأنشطة والخبرات'), y, 13, true);
      page.drawLine({
        start: { x: 51, y: y + 2 },
        end: { x: 544, y: y + 2 },
        color: rgb(0.19, 0.43, 0.8),
        thickness: 1.5,
      });
      y -= 24;
      return;
    }
    page.drawRectangle({ x: 0, y: 747, width: 595, height: 95, color: rgb(0.75, 0.89, 1) });
    page.drawText('Murshid', { x: 49, y: 791, size: 24, font: bold, color: ink });
    page.drawText(dayKey() + '    /    ' + doc.getPageCount(), {
      x: 427,
      y: 794,
      size: 11,
      font: regular,
      color: ink,
    });
    y = 711;
  }
  async function row(a: string, b: string, detail?: string) {
    if (y < (detail ? 300 : 147)) {
      page = doc.addPage([595, 842]);
      await header();
    }
    y -= await write(a, y, 14, true);
    if (b) y -= await write(b, y, 11);
    if (detail) y -= (await write(detail, y - 4, 12)) + 4;
    y -= 14;
    page.drawLine({
      start: { x: 51, y: y + 9 },
      end: { x: 544, y: y + 9 },
      color: rgb(0.86, 0.87, 0.89),
      thickness: 0.8,
    });
    y -= 13;
  }
  await header();
  return { l, doc, row };
}

export async function experiencePdf(
  name: string,
  history: import('@murshid/core/compass').RecordItem[],
  ar: boolean,
  intro = '',
) {
  const { doc, row, l } = await documentRows(ar, {
    name: name === 'Me' ? '' : name.trim().slice(0, 70),
    intro: intro.trim().slice(0, 200),
  });
  const entries = history.filter((r) => r.status === 'attended' && r.note && r.attendedOn);
  if (!entries.length) throw Error('No entries');
  for (const { item, note, attendedOn } of entries) {
    await row(
      l(item.title, item.titleAr || item.title),
      [attendedOn, item.publisher, l(item.place, item.placeAr || item.place)].filter(Boolean).join(' · '),
      note,
    );
  }
  const data = await doc.save();
  save(new Blob([new Uint8Array(data)], { type: 'application/pdf' }), 'Murshid-CV-' + dayKey() + '.pdf');
}

export async function pdf(plan: Schedule, work: Work[], place: string, ar: boolean, staff: boolean) {
  const { doc, l, row } = await documentRows(ar);
  if (!staff) {
    await row(l('Your plan', 'خطتك'), place);
    for (const b of plan.blocks)
      await row(
        pretty(b.date, ar) + '   ' + time(b.at) + ' – ' + time(b.end) + '    ' + b.task.title,
        [b.task.subject, b.task.resource].filter(Boolean).join(' · '),
      );
    for (const c of plan.conflicts)
      await row(
        l('Needs more time', 'يحتاج لوقت إضافي') + ' · ' + c.task.title,
        c.minutes + ' ' + l('min remaining', 'دقيقة متبقية'),
      );
    for (const c of plan.closed.slice(0, 7))
      await row(
        l('Kept free', 'وقت محجوز') + ' · ' + c.title,
        pretty(c.date, ar) + '    ' + time(c.at) + ' – ' + time(c.end),
      );
  }
  await row(
    l('Deadlines', 'المواعيد'),
    l('Dates and estimates from your workspace', 'المواعيد والمدد من مساحتك'),
  );
  for (const w of work)
    await row(
      w.title + '  ·  ' + w.date,
      [
        w.group,
        w.subject,
        w.minutes + ' ' + l('min', 'دقيقة'),
        w.handin ? l('Submitted', 'تم التسليم') : w.done ? l('Done', 'منجز') : '',
        w.resource,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  const data = await doc.save();
  save(new Blob([new Uint8Array(data)], { type: 'application/pdf' }), 'Murshid-' + dayKey() + '.pdf');
}
