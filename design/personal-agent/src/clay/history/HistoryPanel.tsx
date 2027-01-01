import { useState } from 'react';
import { dayLabel } from '@/components/judges/week';
import { dates } from '../../plan';
import type { Chart } from '../ConversationModel';
import type { Locale } from '../places';
import { ClayButton } from '../controls';
import { ClayIcon } from '../icons';
import { MessageCircle, PanelLeft, PenLine, Trash2, X, Search, Check, ChartColumn } from '../glyphs';
import { type ConversationRecord, chartsFor, chatName, chartName, repeatNumbers } from './book';
import './history.css';

type Props = Locale & {
  chats: ConversationRecord[];
  activeId?: string;
  expanded?: Chart;
  onNew: () => void;
  onClose: () => void;
  onChat: (r: ConversationRecord) => void;
  onDelete: (r: ConversationRecord) => void;
  onChart: (c?: Chart) => void;
  student: boolean;
  busy: boolean;
  modal?: boolean;
  hasTask: boolean;
  onTask: () => void;
  onBrowse: () => void;
};
const norm = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .toLowerCase()
    .trim();
export function HistoryPanel({
  l,
  ar,
  chats,
  activeId,
  expanded,
  onNew,
  onClose,
  onChat,
  onDelete,
  onChart,
  student,
  busy,
  modal,
  hasTask,
  onTask,
  onBrowse,
}: Props) {
  const [filter, set] = useState('');
  const [confirm, ask] = useState('');
  const [looking, find] = useState(false);
  const term = norm(filter);
  const items = chats.filter(
    (r) =>
      !term ||
      norm(chatName(r, l)).includes(term) ||
      r.turns.some((t) => norm([t.question, ...t.messages].join(' ')).includes(term)),
  );
  const graphs = chartsFor(chats).filter(
    (v) => !term || norm([chartName(v.chart, l), v.label].join(' ')).includes(term),
  );
  const chatNumbers = repeatNumbers(items.map((r) => chatName(r, l)));
  const graphNumbers = repeatNumbers(graphs.map(({ chart }) => chartName(chart, l) + ' ' + chart.spec.day));
  const badge = (n: number) =>
    n ? <small className="repeat-index">{n.toLocaleString(ar ? 'ar-u-nu-arab' : 'en')}</small> : null;
  const group = l('Chats and charts', 'المحادثات والرسوم');
  const dismiss = l('Close history', 'إغلاق السجل');
  const hint = l('Search history', 'بحث في السجل');
  const created = l('New chat', 'محادثة جديدة');
  const confirmLabel = l('Delete this chat and its charts?', 'حذف المحادثة ورسومها؟');
  return (
    <aside className="thread-list" aria-label={group}>
      <div className="list-banner">
        <span>{l('Murshid', 'مرشد')}</span>
        <button
          onClick={() => {
            find(!looking);
            set('');
          }}
          title={hint}
          aria-label={hint}
          aria-expanded={looking}
        >
          <Search size={18} />
        </button>
        <button onClick={onClose} title={dismiss} aria-label={dismiss}>
          {modal ? <X size={19} /> : <PanelLeft size={18} />}
        </button>
      </div>
      <div className="list-compose">
        <ClayButton tone="secondary" compact onClick={onNew} disabled={busy} icon={<PenLine size={17} />}>
          {created}
        </ClayButton>
      </div>
      {looking && (
        <label className="list-lookup">
          <input
            type="text"
            autoFocus
            placeholder={hint}
            value={filter}
            onChange={(e) => set(e.target.value)}
            aria-label={hint}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                e.preventDefault();
                set('');
                find(false);
              }
            }}
          />
          {filter && (
            <button aria-label={l('Clear', 'محو')} onClick={() => set('')}>
              <X size={14} />
            </button>
          )}
        </label>
      )}
      <div className="history-scroll">
        <section>
          <h2>{l('Recent chats', 'آخر المحادثات')}</h2>
          {!items.length && (
            <p>
              {term
                ? l('No matching chats.', 'لا توجد محادثات مطابقة.')
                : l('Your conversations will appear here.', 'ستظهر محادثاتك هنا.')}
            </p>
          )}
          {items.map((r, i) => {
            const title = chatName(r, l);
            const full = title + (chatNumbers[i] ? ' · ' + chatNumbers[i] : '');
            if (r.id === confirm)
              return (
                <div className="list-delete" key={r.id}>
                  <span>{confirmLabel}</span>
                  <div>
                    <button
                      onClick={() => {
                        onDelete(r);
                        ask('');
                      }}
                      disabled={busy}
                    >
                      <Check size={15} />
                      {l('Delete', 'حذف')}
                    </button>
                    <button onClick={() => ask('')}>{l('Cancel', 'إلغاء')}</button>
                  </div>
                </div>
              );
            return (
              <div key={r.id} className="history-item" data-on={r.id === activeId}>
                <button
                  onClick={() => onChat(r)}
                  title={full}
                  aria-current={r.id === activeId ? 'page' : undefined}
                  disabled={busy}
                  className="history-open"
                >
                  <MessageCircle size={16} />
                  <span dir="auto">{title}</span>
                  {badge(chatNumbers[i])}
                </button>
                <button
                  onClick={() => ask(r.id)}
                  className="list-trash"
                  aria-label={l('Delete chat ', 'حذف المحادثة ') + full}
                  disabled={busy}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </section>
        {student && (
          <section>
            <h2>{l('Charts', 'الرسوم')}</h2>
            {!term && (
              <button className="list-week" onClick={() => onChart()}>
                <ClayIcon name="insights" size={24} />
                <span>{l('Weekly overview', 'نظرة على الأسبوع')}</span>
              </button>
            )}
            {graphs.map(({ thread, index, chart, label }, i) => {
              const day = chart.spec.day;
              return (
                <button
                  className="list-chart"
                  title={label}
                  key={thread + ':' + index}
                  aria-current={expanded === chart ? 'page' : undefined}
                  onClick={() => onChart(chart)}
                >
                  <ChartColumn size={17} />
                  <span>
                    <b>
                      {chartName(chart, l)}
                      {day >= 0 ? ' · ' + dayLabel(dates[day], ar) : ''}
                    </b>
                    <small dir="auto">{label}</small>
                  </span>
                  {badge(graphNumbers[i])}
                </button>
              );
            })}
            {!graphs.length && !!term && <p>{l('No matching charts.', 'لا توجد رسوم مطابقة.')}</p>}
          </section>
        )}
        {student && hasTask && !term && (
          <section className="list-task">
            <h2>{l('Coming up', 'قريبًا')}</h2>
            <button onClick={onTask} disabled={busy}>
              <ClayIcon name="physics" size={33} />
              <span>
                {l('Physics lab report', 'تقرير الفيزياء')}
                <small>{l('Due Wed, 9 am', 'الأربعاء، 9 صباحًا')}</small>
              </span>
            </button>
          </section>
        )}
      </div>
      <button className="list-footer" onClick={onBrowse}>
        <ClayIcon name="help" size={22} />
        {l('How Murshid works', 'كيف يعمل مرشد؟')}
      </button>
    </aside>
  );
}
