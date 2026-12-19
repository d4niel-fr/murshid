#!/usr/bin/env node
/** Browser smoke test. Uses an isolated local demo in a clean profile and never submits a school request. */
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';

const { chromium, webkit } = createRequire(import.meta.url)('playwright-core');
const origin = new URL(process.argv[2] ?? 'http://localhost:3000').origin;
const browser = process.argv.includes('--webkit')
  ? await webkit.launch()
  : await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const failures = [];
page.on('pageerror', (error) => failures.push(error.message));
await page.route('**/api/**', async (route) => {
  const request = route.request();
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.continue();
  failures.push('Unexpected API write to ' + new URL(request.url()).pathname);
  await route.abort();
});
page.setDefaultTimeout(10000);
const find = (selector) => page.locator(selector);
const button = (name) => page.getByRole('button', { name, exact: true }).first();
const press = (key) => page.keyboard.press(key);
const demo = async (role) => {
  await page.goto(origin + '/demo/' + role, { waitUntil: 'domcontentloaded' });
  await find('.mw main').waitFor();
  const expected = { admin: 'campus', teacher: 'desk', student: 'field' }[role];
  const scene = await find('.mp-still').evaluate((el) => getComputedStyle(el).backgroundImage);
  assert.ok(scene.includes(expected + '.webp'), 'Missing illustration for ' + role);
  assert.equal(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return (
        document.fonts.check('650 20px "Murshid DM"') &&
        getComputedStyle(document.querySelector('main h1')).fontFamily.includes('Murshid DM')
      );
    }),
    true,
  );
};
async function assertFocus(locator) {
  const hasFocus = await locator.evaluate((el) => el === document.activeElement);
  assert.ok(hasFocus, 'Expected focus on ' + locator);
}
async function navigate(from, key, to) {
  await from.focus();
  await press(key);
  await assertFocus(to);
}
async function checkWidth() {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, 'Unexpected horizontal scroll');
}
try {
  await page.addInitScript(() => localStorage.setItem('murshid:cookie-consent', '{"essential":true}'));
  await demo('admin');
  await button('Set up a class').click();
  for (const [field, value] of [
    ['name', 'Section 10'],
    ['teacher', 'Instructor'],
    ['roster', 'First, Second, Third'],
  ]) {
    await find('dialog [name=' + field + ']').fill(value);
  }
  await find('dialog [name=me]').uncheck();
  await button('Assign class').click();
  const rows = find('.mw-table summary');
  await rows.first().waitFor();
  assert.equal(await rows.count(), 3);
  await navigate(rows.first(), 'ArrowDown', rows.nth(1));
  await press('Enter');
  await find('.mw-table details[open]').waitFor();
  await navigate(rows.nth(1), 'End', rows.last());
  await navigate(rows.last(), 'Home', rows.first());
  const filter = page.getByRole('searchbox', { name: 'Search students' });
  await filter.fill('third');
  assert.equal(await rows.count(), 1);
  await press('ArrowDown');
  await assertFocus(filter);
  await filter.clear();
  await navigate(button('Overview'), 'ArrowDown', button('Students'));
  await press('Control+k');
  const search = find('.mp-search input');
  await search.fill('class');
  await press('Escape');
  await search.waitFor({ state: 'hidden' });
  await assertFocus(button('Students'));
  await press('Meta+k');
  await search.fill('section');
  await press('Enter');
  await search.waitFor({ state: 'hidden' });
  await button('Collapse sidebar').click();
  await checkWidth();
  await button('Show sidebar').click();

  await demo('teacher');
  const bars = find('.bars button');
  await navigate(bars.first(), 'ArrowRight', bars.nth(1));
  await press('Enter');
  assert.equal(await bars.nth(1).getAttribute('aria-pressed'), 'true');
  await checkWidth();

  await demo('student');
  const ask = button('Ask Murshid');
  await ask.focus();
  await press('Enter');
  await find('.composer textarea').waitFor();
  await assertFocus(find('.composer textarea'));
  await press('Escape');
  await find('.mw-chat').waitFor({ state: 'hidden' });
  await assertFocus(ask);
  await page.setViewportSize({ width: 375, height: 812 });
  const tabs = find('.mw-nav [data-row]');
  await navigate(tabs.first(), 'ArrowRight', tabs.nth(1));
  await press('Enter');
  await checkWidth();
  await button('Dark appearance').click();
  await button('ع').click();
  await find('html.dark .mw[dir=rtl]').waitFor();
  await navigate(tabs.first(), 'ArrowLeft', tabs.nth(1));
  const days = find('.days button');
  await navigate(days.first(), 'ArrowLeft', days.nth(1));
  await checkWidth();
  assert.deepEqual(failures, []);
  console.log('Passed all three roles, keyboard focus, filters, command search, mobile and RTL.');
} finally {
  await browser.close();
}
