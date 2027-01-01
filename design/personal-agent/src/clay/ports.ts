import type { RefObject } from 'react';
import type { Week } from '@/components/judges/week';
import type { Offer, Assignment } from '../plan';
import type { Role } from '../Presence';
import type { Locale, Place } from './places';

type Route = Locale & {
  week: Week;
  navigate: (place: Place) => void;
  focus: (fill?: string) => void;
  openDay: (day: string) => void;
  offer?: Offer;
  pending: boolean;
};
export type LibraryPage =
  | 'create'
  | 'files'
  | 'school'
  | 'team'
  | 'college'
  | 'opportunities'
  | 'cv'
  | 'week-file';
export type PersonalPage = 'today' | 'week' | 'routine' | 'sharing' | 'connectors' | 'assignments';
export type StaffPage = 'classes' | 'teacher' | 'access' | 'support';
export type LibraryProps = Route & {
  page: LibraryPage;
  onProposal: (plan: Offer, description: string) => void;
  canInvite: boolean;
  onInvite: () => void;
};
export type PersonalProps = Route & {
  page: PersonalPage;
  day: string;
  pick: (day: string) => void;
  /** Changes applied by an explicit action in the local demo */
  write: (next: Week, confirmation?: string) => void;
  onProposal: (plan: Offer, description: string) => void;
  onUndo: () => void;
};
export type StaffProps = Locale & {
  page: StaffPage;
  week: Week;
  role: Exclude<Role, 'student'>;
  pending: boolean;
  write: (next: Week) => void;
  minutes: number;
  day: number;
  onChange: (day: number, minutes: number) => void;
  onPreview: (draft: Assignment) => void;
  navigate: (place: Place) => void;
};
export type BriefProps = Omit<StaffProps, 'page' | 'role' | 'write' | 'onPreview'>;
export type ComposerProps = Locale & {
  personal?: boolean;
  active?: boolean;
  audioFile?: RefObject<HTMLInputElement | null>;
  role: Role;
  value: string;
  onChange: (s: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onSend: (text: string) => void;
  onStop: () => void;
  pending: boolean;
  onTools: () => void;
  online: boolean;
  onGuide: () => void;
};
