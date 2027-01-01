import type { ReactNode } from 'react';
import type { AgentFile } from '@/components/agent/documents';
import type { LibraryProps } from '../ports';
import { ClayIcon, type ClayIconName } from '../icons';
import { ArrowUpRight, ChevronRight, LockKeyhole } from '../glyphs';
import { organizerHost } from '@murshid/core/compass';

export type PageProps = LibraryProps & { edit: (doc: AgentFile, id?: number) => void };

export const cover: Record<AgentFile['kind'], ClayIconName> = {
  cv: 'profile',
  week: 'calendar',
  colleges: 'college',
  team: 'team',
  competition: 'opportunities',
  brief: 'tasks',
};

export function Heading({
  icon,
  title,
  children,
}: {
  icon: ClayIconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="lib-intro">
      <ClayIcon name={icon} size={76} />
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </header>
  );
}

export function Privacy({ children }: { children: ReactNode }) {
  return (
    <p className="lib-privacy">
      <LockKeyhole size={16} />
      <span>{children}</span>
    </p>
  );
}

export function Row({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: ClayIconName;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="lib-row" onClick={onClick}>
      <ClayIcon name={icon} size={44} />
      <span>
        <strong dir="auto">{title}</strong>
        <small dir="auto">{detail}</small>
      </span>
      <ChevronRight className="next" size={17} />
    </button>
  );
}

export function Source({ href, label, children }: { href: string; label: string; children?: ReactNode }) {
  const host = organizerHost(href);
  if (!host) return null;
  return (
    <a
      className="lib-source"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={host}
      aria-label={label}
    >
      {children}
      <ArrowUpRight size={18} className="next" />
    </a>
  );
}

export function Choices<T extends string>({
  options,
  selected,
  choose,
  label,
}: {
  options: readonly (readonly [T, string])[];
  selected: T;
  choose: (s: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="lib-choices">
      {options.map(([value, text]) => (
        <button key={value} aria-pressed={selected === value} onClick={() => choose(value)}>
          {text}
        </button>
      ))}
    </div>
  );
}
