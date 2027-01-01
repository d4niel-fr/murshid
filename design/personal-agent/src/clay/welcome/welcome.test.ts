import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRoute, screenUrl, startingScreen } from './routes';
import { tourEstimates, tourPlan } from './sample';
import { captions } from './captions';
import { openWeek, student } from '@/components/judges/week';
import { savedReport } from '../../plan';

const entry = 'https://murshid-judges.vercel.app';
const light = { light: true, ar: false, variant: 'peach' } as const;
test('Judges root, old tour link, app and role deep links open the right view', () => {
  for (const path of ['/', '/?lang=ar', '/?theme=dark&headphones=lime', '/#school', '/offline']) {
    assert.equal(readRoute(new URL(path, entry)).screen, 'home');
  }
  for (const path of [
    '/tour',
    '/?guide=1',
    '/judges?guide=1',
    '/offline?guide=1',
    '/?guide=1&role=admin',
  ]) {
    assert.equal(readRoute(new URL(path, entry)).screen, 'tour');
  }
  for (const path of ['/judges', '/judges/', '/?role=student', '/#insights', '/offline?chat=1']) {
    assert.equal(readRoute(new URL(path, entry)).screen, 'chat');
  }
  assert.deepEqual(readRoute(new URL('/?role=teacher', entry)), { screen: 'chat', role: 'teacher' });
  assert.deepEqual(readRoute(new URL('/?role=admin', entry)), { screen: 'chat', role: 'admin' });
});
test('Only known preferences cross between home, tour and chat. File copies stay offline.', () => {
  const home = new URL('/?text=sample&next=external', entry);
  assert.equal(screenUrl(home, 'chat', light, 'student'), '/judges');
  assert.equal(screenUrl(home, 'tour', light, 'student'), '/?guide=1');
  assert.equal(
    screenUrl(home, 'chat', { ar: true, light: false, variant: 'lime' }, 'teacher'),
    '/judges?role=teacher&lang=ar&theme=dark&headphones=lime',
  );
  const offline = new URL('/offline.html?guide=1', entry);
  assert.equal(screenUrl(offline, 'chat', light, 'admin'), '/offline.html?chat=1&role=admin');
  for (const screen of ['home', 'tour', 'chat'] as const) {
    const file = new URL('file:///demo.html');
    const target = new URL(screenUrl(file, screen, light, 'student'), file);
    assert.equal(readRoute(target).screen, screen);
    assert.equal(target.protocol, 'file:');
  }
});
test('A class introduction precedes every first visit, even through old deep links', () => {
  for (const path of [
    '/demo',
    '/judges',
    '/?guide=1',
    '/tour',
    '/?role=admin',
    '/judges?role=teacher',
    '/offline?brief=1',
    '/#insights',
  ]) {
    const route = readRoute(new URL(path, entry));
    assert.equal(startingScreen(route.screen, false, true), 'brief');
    assert.equal(startingScreen(route.screen, true, true), route.screen);
  }
  for (const mode of ['login', 'signup', 'account'] as const) {
    const dest = screenUrl(new URL('/judges?role=admin&next=secret', entry), mode, light, 'admin');
    assert.equal(dest, mode === 'account' ? '/app' : '/' + mode);
    assert.deepEqual(readRoute(new URL(dest + '?role=admin', entry)), { screen: mode, role: 'student' });
    assert.equal(startingScreen(mode, false, false), 'home');
    assert.equal(screenUrl(new URL('/offline', entry), mode, light, 'admin'), '#home');
  }
});
test('The tour exercises the planner, fits dinner and saves only in its own practice week', () => {
  const example = tourPlan();
  assert.equal(example.minutes, 90);
  assert.deepEqual([example.report.primary.start, example.report.primary.end], [1080, 1180]);
  assert.deepEqual([example.later.primary.start, example.later.primary.end], [1140, 1240]);
  assert.equal(savedReport(example.saved)?.primary.start, 1140);
  assert.equal(savedReport(example.week), undefined);
  assert.deepEqual(example.week, openWeek());
});
test('Sharing is opt-in and changes the teacher chart and narration together in both languages', () => {
  const plan = tourPlan();
  for (const [share, tue, thu] of [
    [false, 4, 6],
    [true, 5, 7],
  ] as const) {
    const state = tourEstimates(plan.saved, share);
    assert.deepEqual([state.counts.fits[1], state.counts.fits[3], state.shared], [tue, thu, thu]);
    assert.equal(state.counts.help, false);
    for (const ar of [true, false]) {
      const copy = captions(plan, state, ar, (en, arabic) => (ar ? arabic : en));
      assert.equal(copy.length, 8);
      assert.ok(copy[4].say.includes(String(tue)));
      assert.ok(copy[5].say.includes(String(thu)));
    }
    assert.equal(student(plan.saved).journal.prefs.share, false);
  }
});
