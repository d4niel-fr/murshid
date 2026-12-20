import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  Clock3,
  FileDown,
  LockKeyhole,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  preferences,
  topics,
  unavailable,
  type Student,
  type RecordItem,
  type Match,
  type Listing,
} from '@murshid/core/compass';
import { Glyph, useDesk } from './workspace-kit';
import {
  artFor,
  dueText,
  eventDate,
  explain,
  nextNudge,
  placeOf,
  short,
  skill,
  statusName,
  titleOf,
  topicName,
} from './discovery';

type StudentProps = { v: Student };
export function Suggestion({ v }: StudentProps) {
  const { l, ar, feed, open, go } = useDesk();
  const n = nextNudge(feed, v, l, ar);
  if (!n) return null;
  return (
    <div className="opp-nudge">
      <button onClick={() => open('pick:' + n.item.id)}>
        <Glyph name={n.item.topic === 'basketball' ? 'basketball' : 'scope'} />
        <span>
          <small>{n.label}</small>
          <strong>{titleOf(n.item, l)}</strong> <span>{n.hint}</span>
        </span>
        <ArrowUpRight />
      </button>
      <button className="quiet opp-browse" onClick={() => go('explore')}>
        {l('See opportunities', 'عرض الفرص')} <ArrowRight />
      </button>
    </div>
  );
}
function OrganizerCredit() {
  const { l, feed } = useDesk();
  const { sources } = feed;
  return (
    <p className="opp-credit">
      {l('Event listings from ', 'الفعاليات من ')}
      <a href="https://hackathons.hackclub.com/" rel="noopener noreferrer" target="_blank">
        Hack Club Hackathons
      </a>
      {l(', ', '، ')}
      <a href="https://mymun.com/conferences/united-arab-emirates" rel="noopener noreferrer" target="_blank">
        mymun
      </a>
      {l(' and ', ' و')}
      <a href="https://dubaischoolsgames.ae/events" rel="noopener noreferrer" target="_blank">
        Dubai Schools Games
      </a>
      .{' '}
      {!sources
        ? l('Checking for new events…', 'جارٍ البحث عن فعاليات…')
        : !sources.games || !sources.club || !sources.mun
          ? l(
              'Showing the latest saved listings; one source didn’t answer just now. Check eligibility and fees with each organizer.',
              'أعرض آخر الفرص المحفوظة؛ أحد المصادر لم يستجب الآن. راجع الشروط والرسوم مع كل منظّم.',
            )
          : l('Check eligibility and fees with each organizer.', 'راجع الشروط والرسوم مع كل منظّم.')}
    </p>
  );
}
function Save({ x }: { x: Listing }) {
  const { l, send, busy } = useDesk();
  return (
    <button
      className="icon opp-save"
      disabled={busy}
      aria-label={l('Save ', 'احفظ ') + titleOf(x, l)}
      onClick={() =>
        send(
          { kind: 'discover', command: { op: 'track', item: snapshot(x), status: 'saved' } },
          l(
            'Saved. I’ll flag upcoming deadlines on Today.',
            'تم الحفظ. سأذكّرك بالمواعيد القريبة في صفحة اليوم.',
          ),
        )
      }
    >
      <Bookmark />
    </button>
  );
}
/** A school listing is re-read by ID in the shared command. Never submit the
 * projection-only fields (availability, enrollment or closed state). */
export function snapshot(x: Listing): Listing {
  if (x.source !== 'school') return x;
  const { id, title, topic, details, place, date, start, end, deadline, url, source, route } = x;
  return { id, title, topic, details, place, date, start, end, deadline, url, source, route };
}
function Featured({ m, v }: StudentProps & { m: Match }) {
  const { ar, l, open } = useDesk();
  const x = m.item;
  return (
    <section className={'opp-hero tone-' + x.topic} key={x.id}>
      <div className="opp-visual">
        <Glyph name={artFor(x.topic)} />
      </div>
      <small>{explain(m, l)}</small>
      <h2>{titleOf(x, l)}</h2>
      <p>{skill(x.topic, l)}</p>
      <div className="opp-meta">
        <span>{placeOf(x, l)}</span>
        {x.date && <span>{eventDate(x, ar)}</span>}
      </div>
      <div className="row">
        <button className="primary" onClick={() => open('pick:' + x.id)}>
          {l('View details', 'التفاصيل')} <ArrowUpRight />
        </button>
        <Save x={x} />
        <span className="opp-tag">{dueText(x, l, ar, v.now)}</span>
      </div>
    </section>
  );
}
function ListingRow({ x, m, r, v }: StudentProps & { x: Listing; m?: Match; r?: RecordItem }) {
  const { ar, l, open } = useDesk();
  const cv = r?.status === 'attended';
  return (
    <div className={'opp-line tone-' + x.topic}>
      <button className="opp-open" data-row="" onClick={() => open('pick:' + x.id)}>
        <span className="opp-block">
          <Glyph name={cv ? 'cup' : artFor(x.topic)} />
        </span>
        <span className="opp-desc">
          <small>
            {r ? statusName(r.status, l) : m ? explain(m, l) : topicName(x.topic, l)}
            {x.source === 'school' && m?.byInterest ? ' · ' + l('School', 'المدرسة') : ''}
          </small>
          <strong>{titleOf(x, l)}</strong>
          <span>{cv ? r.note : [placeOf(x, l), eventDate(x, ar)].filter(Boolean).join(' · ')}</span>
          {m?.conflict && (
            <span className="flag">
              <Clock3 /> {l('Overlaps a personal plan', 'يتعارض مع موعد خاص')}
            </span>
          )}
        </span>
        <span className="opp-when">
          {cv && r.attendedOn ? (
            r.attendedOn
          ) : r?.status === 'joined' || r?.status === 'applied' ? (
            <Check />
          ) : (
            dueText(x, l, ar, v.now)
          )}
        </span>
      </button>
      {r ? (
        <button
          className="icon quiet"
          onClick={() => open('pick:' + x.id)}
          aria-label={l('Details for ', 'التفاصيل ') + titleOf(x, l)}
        >
          <ArrowUpRight />
        </button>
      ) : (
        <Save x={x} />
      )}
    </div>
  );
}
function Journey({ v }: StudentProps) {
  const { ar, l, open, feed } = useDesk();
  const prefs = preferences(v.journal, v.profile);
  const planned = feed.history
    .filter(
      (r) =>
        ['joined', 'applied', 'saved'].includes(r.status) && !unavailable(r.item, v.now) && r.item.deadline,
    )
    .sort((a, b) => a.item.deadline!.localeCompare(b.item.deadline!));
  return (
    <aside className="opp-journey">
      <section className="paper stack">
        <header>
          <h2>{l('My goals', 'أهدافي')}</h2>
          <button
            className="icon"
            onClick={() => open('interests')}
            aria-label={l('Edit interests', 'عدّل اهتماماتي')}
          >
            <SlidersHorizontal />
          </button>
        </header>
        {prefs.goal ? (
          <strong dir="auto">{prefs.goal}</strong>
        ) : (
          <p>
            {l(
              'Want to speak up in a debate, make a team or build your first app? Tell me what to look for.',
              'هل تحلم بالمناظرة أو الانضمام لفريق أو بناء تطبيقك الأول؟ أخبرني بما تبحث عنه.',
            )}
          </p>
        )}
        {!!prefs.topics.length && (
          <div className="row">
            {prefs.topics.map((t) => (
              <span key={t} className="opp-interest">
                {topicName(t, l)}
              </span>
            ))}
          </div>
        )}
        <button onClick={() => open('interests')}>
          {prefs.goal || prefs.topics.length
            ? l('Adjust matches', 'عدّل الترشيحات')
            : l('Choose interests', 'اختر اهتماماتك')}{' '}
          <ArrowRight />
        </button>
        <p className="opp-lock">
          <LockKeyhole />
          {l('Only you can see your goals.', 'أهدافك خاصة بك.')}
        </p>
      </section>
      {!!planned.filter((r) => r.status === 'saved').length && (
        <section className="paper stack">
          <h3>{l('Saved deadlines', 'مواعيد التقديم')}</h3>
          {planned
            .filter((r) => r.status === 'saved')
            .slice(0, 3)
            .map((r) => (
              <button className="opp-date" key={r.item.id} onClick={() => open('pick:' + r.item.id)}>
                <time>{short(r.item.deadline!, ar)}</time>
                <span>{titleOf(r.item, l)}</span>
              </button>
            ))}
        </section>
      )}
    </aside>
  );
}
type Page = 'matches' | 'school' | 'saved' | 'cv';
export function Explore({ v }: StudentProps) {
  const { l, feed, open, ar, notice } = useDesk();
  const [tab, switchTo] = useState<Page>('matches'),
    [q, search] = useState(''),
    [topic, filter] = useState(''),
    [exporting, wait] = useState(false);
  const [name, rename] = useState(v.actor.name === 'Me' ? '' : v.actor.name),
    [intro, summarize] = useState(''),
    [omitted, omit] = useState<string[]>([]);
  const matching = tab === 'matches' || tab === 'school';
  const saved = feed.history.filter((x) => !['hidden', 'attended'].includes(x.status));
  const hidden = feed.history.filter((x) => x.status === 'hidden');
  const cv = feed.history
    .filter((x) => x.status === 'attended')
    .sort((a, b) => b.attendedOn!.localeCompare(a.attendedOn!));
  const included = cv.filter((r) => !omitted.includes(r.item.id));
  const hits = (item: Listing) =>
    (!topic || topic === item.topic) &&
    (!q.trim() ||
      [
        item.title,
        item.titleAr,
        item.publisher,
        item.place,
        item.placeAr,
        item.topic,
        topicName(item.topic, l),
        item.details,
        item.detailsAr,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()));
  const matches = feed.ranked.filter(
    (m) => hits(m.item) && (tab === 'matches' || m.item.source === 'school'),
  );
  const spotlight = matches.find((m) => !m.conflict);
  const body = matches.filter((m) => m !== spotlight);
  const tracked = tab === 'cv' ? cv : saved;
  const tabs: [Page, string][] = [
    ['matches', l('For you', 'لك')],
    ['school', l('School', 'المدرسة')],
    ['saved', l('Saved', 'المحفوظة') + (saved.length ? ' ' + saved.length : '')],
    ['cv', l('My CV', 'سيرتي')],
  ];
  async function download() {
    wait(true);
    try {
      await (await import('./files')).experiencePdf(name, included, ar, intro);
    } catch {
      notice(l('PDF couldn’t be saved. Try again.', 'تعذّر حفظ الملف. حاول مجددًا.'));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="opp">
      <header className="opp-header">
        <h1>{l('Opportunities', 'الفرص')}</h1>
        <button
          className="opp-choose"
          onClick={() => open('interests')}
          aria-label={l('Choose interests', 'اختر اهتماماتك')}
        >
          <SlidersHorizontal />
          <span>{l('My goals', 'أهدافي')}</span>
        </button>
      </header>
      <div className="opp-tabs" data-rows="horizontal" role="group" aria-label={l('Opportunities', 'الفرص')}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            data-row=""
            aria-pressed={id === tab}
            onClick={() => {
              switchTo(id);
              filter('');
              search('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="opp-layout">
        <div className="stack">
          {matching ? (
            <>
              <div className="opp-search">
                <div>
                  <Search />
                  <input
                    aria-label={l('Search opportunities', 'ابحث عن فرص')}
                    value={q}
                    onChange={(e) => search(e.target.value)}
                    placeholder={l('Search…', 'بحث…')}
                  />
                  {q && (
                    <button className="icon quiet" aria-label={l('Clear', 'مسح')} onClick={() => search('')}>
                      <X />
                    </button>
                  )}
                </div>
                <label>
                  <select
                    aria-label={l('Filter by interest', 'تصفية حسب الاهتمام')}
                    value={topic}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">{l('All interests', 'كل الاهتمامات')}</option>
                    {topics.map((t) => (
                      <option key={t} value={t}>
                        {topicName(t, l)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {spotlight && <Featured v={v} m={spotlight} />}
              {!matches.length && (
                <section className="paper stack mw-empty opp-empty">
                  <Glyph name="scope" />
                  <h2>
                    {tab === 'school' && !topic && !q
                      ? l('No new school events yet', 'لا توجد فعاليات مدرسية جديدة')
                      : l('No new matches here', 'لا توجد ترشيحات جديدة')}
                  </h2>
                  <p>
                    {l(
                      'Saved events stay in Saved. I’ll look again when the listings change.',
                      'تبقى اختياراتك في المحفوظات. سأبحث مجددًا عند تغيّر الفرص.',
                    )}
                  </p>
                  <button
                    onClick={() => {
                      switchTo('matches');
                      filter('');
                      search('');
                    }}
                  >
                    {l('Browse all', 'عرض الكل')}
                  </button>
                </section>
              )}
              {!!body.length && (
                <section className="opp-list" data-rows="">
                  <h3>
                    {spotlight
                      ? l('More to explore', 'المزيد من الفرص')
                      : l('Check your schedule', 'راجع جدولك')}
                  </h3>
                  {body.map((m) => (
                    <ListingRow v={v} key={m.item.id} x={m.item} m={m} />
                  ))}
                </section>
              )}
              <OrganizerCredit />
            </>
          ) : (
            <>
              <section className={'opp-hero opp-log ' + (tab === 'cv' ? 'tone-business' : 'tone-service')}>
                <div className="opp-visual">
                  <Glyph name={tab === 'cv' ? 'cup' : 'notes'} />
                </div>
                <small>
                  <LockKeyhole /> {l('Private to you', 'خاص بك')}
                </small>
                <h2>
                  {tab === 'cv' ? l('My experience', 'خبراتي') : l('Saved & signed up', 'محفوظاتي وتسجيلاتي')}
                </h2>
                <p>
                  {tab === 'cv'
                    ? l(
                        'After you take part, open a saved event and describe what you did. Only those entries go into your CV.',
                        'بعد المشاركة افتح فرصة محفوظة وصف مساهمتك لتضيفها إلى سيرتك.',
                      )
                    : l(
                        'Keep a shortlist here. I’ll flag deadlines on Today during the last week.',
                        'احفظ فرصك هنا وسأذكّرك على صفحة اليوم في الأسبوع الأخير قبل التقديم.',
                      )}
                </p>
                <div className="row">
                  {tab === 'cv' && cv.length > 0 ? (
                    <button disabled={exporting || !included.length} className="primary" onClick={download}>
                      <FileDown />
                      {l('Download CV PDF', 'تنزيل السيرة PDF')}
                    </button>
                  ) : (
                    <button
                      className="primary"
                      onClick={() => switchTo(tab === 'cv' && saved.length ? 'saved' : 'matches')}
                    >
                      {tab === 'cv' && saved.length
                        ? l('Open saved events', 'افتح المحفوظات')
                        : l('Find opportunities', 'اكتشف الفرص')}{' '}
                      <ArrowRight />
                    </button>
                  )}
                </div>
              </section>
              {tab === 'cv' && cv.length > 0 && (
                <details className="opp-custom paper">
                  <summary>{l('Customize your PDF', 'تخصيص ملفك')}</summary>
                  <p>
                    {l(
                      'Choose what to include. These export settings stay on this screen.',
                      'اختر المحتوى الذي تريد تضمينه. تبقى إعدادات التصدير في هذه الشاشة فقط.',
                    )}
                  </p>
                  <label>
                    {l('Display name', 'الاسم المعروض')}
                    <input
                      maxLength={70}
                      value={name}
                      onChange={(e) => rename(e.target.value)}
                      dir="auto"
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    {l('Short introduction (optional)', 'نبذة قصيرة (اختياري)')}
                    <textarea
                      maxLength={200}
                      rows={3}
                      value={intro}
                      onChange={(e) => summarize(e.target.value)}
                      dir="auto"
                      autoComplete="off"
                    />
                  </label>
                  {cv.map(({ item }) => (
                    <label className="check" key={item.id}>
                      <input
                        type="checkbox"
                        checked={!omitted.includes(item.id)}
                        onChange={(e) =>
                          omit(
                            e.target.checked ? omitted.filter((id) => id !== item.id) : [...omitted, item.id],
                          )
                        }
                      />
                      {titleOf(item, l)}
                    </label>
                  ))}
                  {!included.length && (
                    <p className="flag">{l('Choose an entry for your PDF.', 'اختر سجلًا لتصديره.')}</p>
                  )}
                </details>
              )}
              {!!tracked.length && (
                <section className="opp-list" data-rows="">
                  {tracked.map((r) => (
                    <ListingRow key={r.item.id} v={v} r={r} x={r.item} />
                  ))}
                </section>
              )}
              {tab === 'saved' && !!hidden.length && (
                <details className="paper" data-rows="">
                  <summary>
                    {l('Hidden opportunities', 'الفرص المخفية')} ({hidden.length})
                  </summary>
                  {hidden.map((r) => (
                    <ListingRow key={r.item.id} v={v} r={r} x={r.item} />
                  ))}
                </details>
              )}
            </>
          )}
        </div>
        <Journey v={v} />
      </div>
    </div>
  );
}
