import { describe, it, expect } from 'vitest';
import { noticeTitle, readNotice } from './notice';
import { commitSample, openWeek, teacherView, student } from '../judges/week';
import { teamWork } from './decisions';
describe('student-selected school mail', () => {
  it('keeps only a decoded subject and discards the sender, body and any attachments', async () => {
    const eml = new File(
      [
        'From: synthetic@example.invalid\r\nSubject: Fwd: Robotics\r\n meeting\r\n\r\nSubject: Not the title\n\nPrivate text',
      ],
      'notice.eml',
    );
    expect(await readNotice(eml)).toBe('Robotics meeting');
    expect(noticeTitle('Subject: =?UTF-8?Q?Science_=26_art?=')).toBe('Science & art');
    expect(noticeTitle('Subject: =?UTF-8?B?2LPYp9i52Kk=?=')).toBe('ساعة');
  });
  it('rejects unsupported or sensitive subjects and incomplete files', async () => {
    for (const s of [
      'Subject: One\nSubject: Two',
      'Subject: <b>Title</b>',
      'Subject: name@example.invalid',
      'Subject: https://example.org',
      'Subject: My password is sample',
      'Subject: =?utf-8?B?*?=',
      'From: a\n\nSubject: Body',
    ])
      expect(noticeTitle(s)).toBeUndefined();
    expect(await readNotice(new File(['Subject: A\n\nbody'], 'hidden.html'))).toBeUndefined();
    expect(await readNotice(new File(['Subject: A'], 'partial.eml'))).toBeUndefined();
  });
  it('requires a per-student grant and an explicit save, then keeps the task private', () => {
    const w = openWeek();
    const action = {
      kind: 'emailTask',
      value: {
        title: 'School art exhibition',
        subject: 'School email',
        due: '2026-12-31',
        by: 930,
        minutes: 40,
        url: '',
      },
    } as const;
    const grant = {
      kind: 'connector',
      student: 's0',
      connector: 'email',
      before: false,
      enabled: true,
    } as const;
    expect(commitSample(w, 'student', action)).toBeUndefined();
    const other = commitSample(w, 'admin', { ...grant, student: 's1' })!;
    expect(commitSample(other, 'student', action)).toBeUndefined();
    const enabled = commitSample(other, 'admin', grant)!;
    expect(student(enabled).jobs).toHaveLength(0);
    const saved = commitSample(enabled, 'student', action)!;
    expect(student(saved).jobs.map((t) => t.title)).toContain(action.value.title);
    expect(teamWork(student(saved))).toHaveLength(0);
    expect(JSON.stringify(teacherView(saved))).not.toContain(action.value.title);
    const revoked = commitSample(saved, 'admin', { ...grant, enabled: false, before: true })!;
    expect(
      commitSample(revoked, 'student', { ...action, value: { ...action.value, title: 'Second notice' } }),
    ).toBeUndefined();
  });
});
