import { parseCalendar, type ImportOptions } from './calendar-import';

self.onmessage = async (message: MessageEvent<{ text: string; options: ImportOptions }>) => {
  try {
    self.postMessage({ rows: await parseCalendar(message.data.text, message.data.options) });
  } catch (e) {
    // Never surface vendor exceptions containing event contents.
    const code = e instanceof Error ? e.message : 'format';
    self.postMessage({ error: /^[a-z]{2,14}$/.test(code) ? code : 'format' });
  }
};
