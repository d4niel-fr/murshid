'use client';

import { useEffect, useId, useRef, useState, type ReactNode, type KeyboardEvent as ReactKey } from 'react';

/** Murshid's open book. The two dog-eared leaves form an M. */
export function PanelMark({ size = 24 }: { size?: number }) {
  return (
    <svg className="mp-mark" aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="8.5" fill="var(--mp-ink, #555dc9)" />
      <path
        d="M5.7 9.5c0-.9.83-1.5 1.69-1.18l6.03 2.21c1.11.4 1.7 1.11 1.7 2.35v11.05c-2.4-1.43-5.38-2.42-8.26-2.92a1.4 1.4 0 0 1-1.16-1.38z"
        fill="white"
      />
      <path
        d="M26.3 9.5c0-.9-.83-1.5-1.69-1.18l-6.03 2.21c-1.11.4-1.7 1.11-1.7 2.35v11.05c2.4-1.43 5.38-2.42 8.26-2.92a1.4 1.4 0 0 0 1.16-1.38z"
        fill="white"
      />
      <path
        d="m5.9 8.89 9.22 15.04C12.54 22.43 9.93 21.6 6.86 21a1.4 1.4 0 0 1-1.16-1.38V9.5zM26.1 8.89l-9.22 15.04c2.58-1.5 5.19-2.33 8.26-2.93a1.4 1.4 0 0 0 1.16-1.38V9.5z"
        fill="var(--mp-ink, #555dc9)"
        opacity=".31"
      />
    </svg>
  );
}

export function Initials({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  const text = [words[0], ...(words.length > 1 ? words.slice(-1) : [])]
    .map((w) => Array.from(w || '')[0])
    .join('')
    .toUpperCase();
  return (
    <span aria-hidden="true" className="mp-initials" data-tint={(name.codePointAt(0) || 0) % 5}>
      {text}
    </span>
  );
}

// Opt-in lists keep native Tab, Enter and Space. Never hijack a form control or nested editing surface.
export function moveInList(e: ReactKey<HTMLElement>) {
  if (
    e.defaultPrevented ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.shiftKey ||
    !(e.target instanceof HTMLElement)
  )
    return;
  if (e.target.closest('input,textarea,select,[contenteditable=true],[role=combobox],[role=slider]')) return;
  const list = e.target.closest<HTMLElement>('[data-rows]');
  if (!list) return;
  if (list.dataset.rows === 'grid') {
    const cell = e.target.closest<HTMLTableCellElement>('td');
    const row = cell?.parentElement as HTMLTableRowElement | null;
    if (!cell || !row) return;
    const rows = Array.from(list.querySelectorAll('tr'));
    const order = getComputedStyle(list).direction === 'rtl' ? -1 : 1;
    let r = rows.indexOf(row),
      c = cell.cellIndex;
    switch (e.key) {
      case 'ArrowRight':
        c += order;
        break;
      case 'ArrowLeft':
        c -= order;
        break;
      case 'ArrowDown':
        r++;
        break;
      case 'ArrowUp':
        r--;
        break;
      case 'Home':
        c = row.querySelector('td')?.cellIndex ?? 0;
        break;
      case 'End':
        c = row.cells.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    rows[r]?.cells[c]?.querySelector<HTMLElement>('[data-row]:not(:disabled)')?.focus();
    return;
  }
  const horizontal =
    list.dataset.rows === 'horizontal' ||
    (list.dataset.rows === 'navigation' && getComputedStyle(list).display === 'flex');
  const rtl = horizontal && getComputedStyle(list).direction === 'rtl';
  const next = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';
  const prev = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
  if (![next, prev, 'Home', 'End'].includes(e.key)) return;
  const items = Array.from(list.querySelectorAll<HTMLElement>('[data-row]:not(:disabled)')).filter(
    (el) => el.closest('[data-rows]') === list && el.getClientRects().length && !el.closest('[inert]'),
  );
  const index = items.findIndex((el) => el.contains(e.target as Node));
  if (index < 0) return;
  const dest = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : index + (e.key === next ? 1 : -1);
  e.preventDefault();
  items[dest]?.focus();
}

export type PanelCommand = { id: string; label: string; detail?: string; icon: ReactNode; run: () => void };

export function usePanelSearch(enabled = true) {
  const [searching, setSearching] = useState(false);
  const [modifier, setModifier] = useState('Ctrl');
  useEffect(() => {
    setModifier(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl');
    function key(e: KeyboardEvent) {
      if (!enabled || e.defaultPrevented || e.altKey || e.shiftKey || e.isComposing) return;
      if (document.querySelector('dialog[open], [role=dialog][aria-modal=true]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching(true);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [enabled]);
  return { searching, setSearching, modifier };
}

export function PanelSearch({
  commands,
  close,
  icon,
  ar = false,
}: {
  commands: PanelCommand[];
  close: () => void;
  icon: ReactNode;
  ar?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [text, query] = useState('');
  const [index, select] = useState(0);
  const items = commands.filter((c) =>
    (c.label + ' ' + (c.detail || '')).toLocaleLowerCase().includes(text.trim().toLocaleLowerCase()),
  );
  const current = Math.min(items.length - 1, index);
  const title = ar ? 'ابحث في مساحة العمل' : 'Search workspace';
  const run = (item: PanelCommand) => {
    ref.current?.close();
    close();
    item.run();
  };
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector('input')?.focus();
    return () => el.close();
  }, []);
  useEffect(() => {
    ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [current, text]);
  return (
    <dialog
      className="mp-search"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.close();
          close();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="mp-search-top">
        {icon}
        <input
          type="search"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder={title}
          aria-label={title}
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={current < 0 ? undefined : id + '-' + current}
          value={text}
          onChange={(e) => {
            query(e.target.value);
            select(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !items.length) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              run(items[current]);
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              select((current + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length);
            }
          }}
        />
        <button type="button" onClick={close} aria-label={ar ? 'إغلاق' : 'Close'}>
          <kbd>Esc</kbd>
        </button>
      </div>
      <div id={id} role="listbox" aria-label={title}>
        {items.map((item, i) => (
          <div
            role="option"
            aria-selected={i === current}
            id={id + '-' + i}
            key={item.id}
            onMouseMove={() => select(i)}
            onClick={() => run(item)}
          >
            {item.icon}
            <span>{item.label}</span>
            <small>{item.detail}</small>
          </div>
        ))}
      </div>
      {!items.length && (
        <p role="status">{ar ? 'لم يتم العثور على نتائج' : 'No matching pages or actions'}</p>
      )}
      <footer>
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        {ar ? 'للتنقّل' : 'Navigate'}
        <kbd>↵</kbd>
        {ar ? 'للفتح' : 'Open'}
      </footer>
    </dialog>
  );
}
