import { askJudge } from '@/components/judges/cloud';

// Vercel guards the entire preview, including /api/judge. Only send its
// browser session back to that same host. The server creates new headers
// for the model proxy and never forwards a cookie or follows a redirect.
export const askPreview: typeof askJudge = (question, signal) => askJudge(question, signal, 'same-origin');
