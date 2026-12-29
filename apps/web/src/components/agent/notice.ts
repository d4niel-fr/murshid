import { studentSafety } from '../../lib/student-safety';

// Read just one selected message envelope, in the student's browser. Never
// render markup, follow links or copy addresses, attachments or the body.
function decodedWord(token: string): string {
  const parts = /^=\?([^?]+)\?([bq])\?([^?]*)\?=$/i.exec(token);
  if (!parts || !/^utf-8$|^us-ascii$|^iso-8859-1$/i.test(parts[1])) throw Error('encoding');
  const binary =
    parts[2].toLowerCase() === 'b'
      ? atob(parts[3])
      : parts[3]
          .replace(/_/g, ' ')
          .replace(/=([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return new TextDecoder(parts[1], { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}
export function noticeTitle(envelope: string): string | undefined {
  if (envelope.length > 32768) return;
  const raw = envelope.split(/\r?\n\r?\n/, 1)[0].replace(/\r?\n[ \t]+/g, ' ');
  const lines = raw.split(/\r?\n/).filter((line) => /^subject:/i.test(line));
  if (lines.length !== 1) return;
  try {
    const title = lines[0]
      .slice(8)
      .trim()
      .replace(/\?=\s+(?==\?)/g, '?=')
      .replace(/=\?[^?]{1,50}\?[bq]\?[^?]{0,400}\?=/gi, decodedWord)
      .replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/i, '')
      .trim();
    if (
      !title ||
      title.length > 90 ||
      /[<>@]|=\?|[\p{C}]|(?:https?:|www\.)/iu.test(title) ||
      studentSafety(title)
    )
      return;
    return title;
  } catch {
    return;
  }
}
export async function readNotice(file: File) {
  if (!/\.eml$/i.test(file.name)) return;
  const header = await file.slice(0, 32768).text();
  if (!/\r?\n\r?\n/.test(header)) return;
  return noticeTitle(header);
}
