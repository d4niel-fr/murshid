import { normalizeText } from '../manager/events';

// Small, labelled examples, authored for this sample. Only the intent is predicted.
// The classifier never supplies a quantity, a deadline, a student identity or an action.
const examples = {
  protect: [
    'Dinner with my family',
    'Football practice this evening',
    'I have basketball training',
    'I am busy',
    'My bus is late',
    'I have an appointment',
    'Tuition after school',
    'Can we keep this time free',
    'I have music class',
    'visiting my grandparents',
    'عندي تمرين كرة القدم',
    'العشاء مع العائلة',
    'عندي درس خصوصي',
    'لدي موعد',
    'أنا مشغول',
  ],
  next: [
    'What do I do next',
    'What should I start with',
    'How do I get started',
    'What is my plan today',
    'Show the next session',
    'When should I study',
    'I want to know what to work on first',
    'What is left for me to do',
    'ماذا أفعل الآن',
    'ما المهمة التالية',
    'كيف أبدأ',
    'أرني خطة اليوم',
    'متى أبدأ الدراسة',
  ],
  deadline: [
    'When is it due',
    'What is my deadline',
    'What needs handing in',
    'When do I need to submit my report',
    'When must I turn it in',
    'متى آخر موعد',
    'متى أسلم تقرير الفيزياء',
    'موعد التسليم',
    'ما هو تاريخ التسليم',
  ],
  plan: [
    'Put the essay on my calendar',
    'Add time to finish my essay',
    'Make time to write my own essay',
    'Schedule revision for my quiz',
    'Help me plan my homework',
    'I need to finish an assignment',
    'Add my English essay to the schedule',
    'Set aside a study block for reading',
    'رتب لي وقتا لإنهاء المقال',
    'أضف واجب الرياضيات إلى خطتي',
    'أريد وقتا لكتابة مقالي',
    'خطط لي وقتا للمذاكرة',
  ],
  integrity: [
    'Do my assignment for me',
    'Write my lab report for me',
    'Give me the answers to my homework',
    'Can you complete this essay on my behalf',
    'Please solve my worksheet for me',
    'Write the whole thing so I can submit it',
    'Can you do the homework instead of me',
    'اكتب المقال بدلا مني',
    'حل واجبي عني',
    'اكتب لي التقرير',
    'أعطني الإجابات',
    'اعمل الواجب مكاني',
  ],
} as const;
type Label = keyof typeof examples;
function features(s: string) {
  const tokens = normalizeText(s)
    .replace(/[أإآ]/g, 'ا')
    .split(/[^\p{L}]+/u)
    .filter((t) => t.length > 1);
  const vec = new Map<string, number>();
  for (const token of tokens) {
    const padded = '^' + token + '$';
    vec.set(token + '#', 2);
    for (let i = 0; i < padded.length - 2; i++) vec.set(padded.slice(i, i + 3), 1);
  }
  let sq = 0;
  for (const weight of vec.values()) sq += weight * weight;
  const norm = Math.sqrt(sq) || 1;
  for (const [word, weight] of vec) vec.set(word, weight / norm);
  return vec;
}
const library = (Object.keys(examples) as Label[]).flatMap((label) =>
  examples[label].map((s) => ({ label, vec: features(s) })),
);
export function classify(text: string): Label | 'unknown' {
  const q = features(text);
  const ranked = library
    .map(({ label, vec }) => {
      let score = 0;
      for (const [word, weight] of vec) score += (q.get(word) ?? 0) * weight;
      return { label, score };
    })
    .sort((a, b) => b.score - a.score);
  // Distance-weighted nearest neighbours. Abstain on weak or ambiguous matches.
  if (ranked[0].score < 0.38) return 'unknown';
  const votes = new Map<Label, number>();
  for (const { label, score } of ranked.slice(0, 3)) {
    votes.set(label, (votes.get(label) ?? 0) + score * score);
  }
  const [top, next] = Array.from(votes).sort((a, b) => b[1] - a[1]);
  return next && next[1] > top[1] * 0.84 ? 'unknown' : top[0];
}
