'use client';

import { useEffect, useId, useRef, useState, type ReactNode, type KeyboardEvent as ReactKey } from 'react';

/** Same compass as the public Murshid wordmark. */
export function PanelMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="mp-mark" aria-hidden="true" width={size} height={size} viewBox="0 0 30 30">
      <rect width="30" height="30" rx="9" fill="#daed28" />
      <g transform="translate(2 2) scale(1.0833)" fill="#082e24">
        <path d="M12 1.8 13.76 7.75 19.21 4.79 16.25 10.24 22.2 12 16.25 13.76 19.21 19.21 13.76 16.25 12 22.2 10.24 16.25 4.79 19.21 7.75 13.76 1.8 12 7.75 10.24 4.79 4.79 10.24 7.75Z" />
        <circle cx="12" cy="12" r="2.1" fill="white" />
      </g>
    </svg>
  );
}

/** The scene is decorative. Titles and controls remain in the document at all screen sizes. */
export function PanelScene() {
  const art = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const sprite = art.current!;
    const header = sprite.closest<HTMLElement>('.mp-stage');
    if (!header) return;
    const role = header.closest<HTMLElement>('[data-desk]')?.dataset.desk;
    const scene = role === 'teacher' ? 'desk' : role === 'student' ? 'field' : 'campus';
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let animation: Animation | undefined;
    let sheet: HTMLImageElement | undefined;
    let fetching = false;
    let active = true;

    // A 4×4 Blender sheet is fetched only on first interaction. Keep the still
    // visible through decoding and return to it when the short gesture ends.
    async function play() {
      if (motion.matches || fetching || animation?.playState === 'running' || !sprite.offsetWidth) return;
      if (!sheet) {
        fetching = true;
        const image = new Image();
        image.src = '/classroom/' + scene + '-motion.webp';
        try {
          await image.decode();
          sheet = image;
        } catch {
          return;
        } finally {
          fetching = false;
        }
      }
      if (!active || motion.matches || !sprite.isConnected) return;
      const frames = Array.from({ length: 17 }, (_, i) => ({
        backgroundImage: 'url("' + sheet!.src + '")',
        backgroundSize: '400% 400%',
        backgroundPosition: ((i % 4) * 100) / 3 + '% ' + ((Math.floor(i / 4) % 4) * 100) / 3 + '%',
        easing: 'steps(1, end)',
      }));
      animation = sprite.animate(frames, { duration: scene === 'desk' ? 900 : 1200 });
    }
    const stop = () => animation?.cancel();
    header.addEventListener('pointerenter', play);
    header.addEventListener('focusin', play);
    motion.addEventListener('change', stop);
    return () => {
      active = false;
      stop();
      header.removeEventListener('pointerenter', play);
      header.removeEventListener('focusin', play);
      motion.removeEventListener('change', stop);
    };
  }, []);
  return (
    <div className="mp-scene" aria-hidden="true">
      <span className="mp-horizon" />
      <span ref={art} className="mp-still">
        <span className="mp-bot" />
      </span>
    </div>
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
