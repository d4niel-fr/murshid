import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import ArrowDownStrip from './ArrowDown.webp';
import ArrowLeftStrip from './ArrowLeft.webp';
import ArrowRightStrip from './ArrowRight.webp';
import ArrowUpStrip from './ArrowUp.webp';
import ArrowUpRightStrip from './ArrowUpRight.webp';
import AudioLinesStrip from './AudioLines.webp';
import BookOpenStrip from './BookOpen.webp';
import CalendarCheckStrip from './CalendarCheck.webp';
import CalendarDaysStrip from './CalendarDays.webp';
import CalendarPlusStrip from './CalendarPlus.webp';
import ChartColumnStrip from './ChartColumn.webp';
import CheckStrip from './Check.webp';
import CheckCheckStrip from './CheckCheck.webp';
import ChevronDownStrip from './ChevronDown.webp';
import ChevronLeftStrip from './ChevronLeft.webp';
import ChevronRightStrip from './ChevronRight.webp';
import ChevronUpStrip from './ChevronUp.webp';
import ChevronsUpDownStrip from './ChevronsUpDown.webp';
import CircleHelpStrip from './CircleHelp.webp';
import Clock3Strip from './Clock3.webp';
import CopyStrip from './Copy.webp';
import DownloadStrip from './Download.webp';
import EllipsisStrip from './Ellipsis.webp';
import ExternalLinkStrip from './ExternalLink.webp';
import EyeStrip from './Eye.webp';
import EyeOffStrip from './EyeOff.webp';
import FilePlus2Strip from './FilePlus2.webp';
import FileTextStrip from './FileText.webp';
import FilesStrip from './Files.webp';
import FlaskConicalStrip from './FlaskConical.webp';
import FolderStrip from './Folder.webp';
import GlobeStrip from './Globe.webp';
import GraduationCapStrip from './GraduationCap.webp';
import InfoStrip from './Info.webp';
import LayersStrip from './Layers.webp';
import Link2Strip from './Link2.webp';
import LoaderCircleStrip from './LoaderCircle.webp';
import LockKeyholeStrip from './LockKeyhole.webp';
import MailStrip from './Mail.webp';
import Maximize2Strip from './Maximize2.webp';
import MenuStrip from './Menu.webp';
import MessageCircleStrip from './MessageCircle.webp';
import MicStrip from './Mic.webp';
import Minimize2Strip from './Minimize2.webp';
import MoonStrip from './Moon.webp';
import NotebookPenStrip from './NotebookPen.webp';
import PanelLeftStrip from './PanelLeft.webp';
import PauseStrip from './Pause.webp';
import PenLineStrip from './PenLine.webp';
import PencilStrip from './Pencil.webp';
import PlayStrip from './Play.webp';
import PlusStrip from './Plus.webp';
import RefreshCwStrip from './RefreshCw.webp';
import ReplyStrip from './Reply.webp';
import RotateCcwStrip from './RotateCcw.webp';
import SearchStrip from './Search.webp';
import SendStrip from './Send.webp';
import Settings2Strip from './Settings2.webp';
import ShieldCheckStrip from './ShieldCheck.webp';
import SlidersHorizontalStrip from './SlidersHorizontal.webp';
import SparklesStrip from './Sparkles.webp';
import SquareStrip from './Square.webp';
import SunStrip from './Sun.webp';
import ThumbsUpStrip from './ThumbsUp.webp';
import Trash2Strip from './Trash2.webp';
import TriangleAlertStrip from './TriangleAlert.webp';
import TrophyStrip from './Trophy.webp';
import Undo2Strip from './Undo2.webp';
import UserRoundStrip from './UserRound.webp';
import UsersStrip from './Users.webp';
import Volume2Strip from './Volume2.webp';
import XStrip from './X.webp';
import './glyphs.css';

export type ClayGlyphProps = ComponentPropsWithoutRef<'svg'> & {
  size?: number | string;
  tone?: 'auto' | 'graphite' | 'ivory';
  title?: string;
};

/**
 * A single WebP strip contains two Cycles renders of the same sculpture.
 * The SVG supplies sizing, accessibility and a viewport for the chosen finish.
 * The clay determines the actual line weight, including when strokeWidth is set.
 */
function sculpt(name: string, strip: string) {
  const Glyph = forwardRef<SVGSVGElement, ClayGlyphProps>(function Glyph(
    { size = 24, width = size, height = size, tone, title, className, children, ...props },
    ref,
  ) {
    const labelled = title || props['aria-label'] || props['aria-labelledby'];
    return (
      <svg
        ref={ref}
        viewBox="0 0 24 24"
        preserveAspectRatio="none"
        width={width}
        height={height}
        overflow="hidden"
        focusable="false"
        aria-hidden={labelled ? undefined : true}
        role={labelled ? 'img' : undefined}
        className={className ? 'clay-glyph ' + className : 'clay-glyph'}
        data-clay-glyph={name}
        data-glyph-tone={tone}
        {...props}
      >
        {title && <title>{title}</title>}
        <image href={strip} width="24" height="48" />
        {children}
      </svg>
    );
  });
  Glyph.displayName = name;
  return Glyph;
}

export type ClayGlyph = ReturnType<typeof sculpt>;
export type LucideIcon = ClayGlyph;

export const ArrowDown = sculpt('ArrowDown', ArrowDownStrip);
export const ArrowLeft = sculpt('ArrowLeft', ArrowLeftStrip);
export const ArrowRight = sculpt('ArrowRight', ArrowRightStrip);
export const ArrowUp = sculpt('ArrowUp', ArrowUpStrip);
export const ArrowUpRight = sculpt('ArrowUpRight', ArrowUpRightStrip);
export const AudioLines = sculpt('AudioLines', AudioLinesStrip);
export const BookOpen = sculpt('BookOpen', BookOpenStrip);
export const CalendarCheck = sculpt('CalendarCheck', CalendarCheckStrip);
export const CalendarDays = sculpt('CalendarDays', CalendarDaysStrip);
export const CalendarPlus = sculpt('CalendarPlus', CalendarPlusStrip);
export const ChartColumn = sculpt('ChartColumn', ChartColumnStrip);
export const Check = sculpt('Check', CheckStrip);
export const CheckCheck = sculpt('CheckCheck', CheckCheckStrip);
export const ChevronDown = sculpt('ChevronDown', ChevronDownStrip);
export const ChevronLeft = sculpt('ChevronLeft', ChevronLeftStrip);
export const ChevronRight = sculpt('ChevronRight', ChevronRightStrip);
export const ChevronUp = sculpt('ChevronUp', ChevronUpStrip);
export const ChevronsUpDown = sculpt('ChevronsUpDown', ChevronsUpDownStrip);
export const CircleHelp = sculpt('CircleHelp', CircleHelpStrip);
export const Clock3 = sculpt('Clock3', Clock3Strip);
export const Copy = sculpt('Copy', CopyStrip);
export const Download = sculpt('Download', DownloadStrip);
export const Ellipsis = sculpt('Ellipsis', EllipsisStrip);
export const ExternalLink = sculpt('ExternalLink', ExternalLinkStrip);
export const Eye = sculpt('Eye', EyeStrip);
export const EyeOff = sculpt('EyeOff', EyeOffStrip);
export const FilePlus2 = sculpt('FilePlus2', FilePlus2Strip);
export const FileText = sculpt('FileText', FileTextStrip);
export const Files = sculpt('Files', FilesStrip);
export const FlaskConical = sculpt('FlaskConical', FlaskConicalStrip);
export const Folder = sculpt('Folder', FolderStrip);
export const Globe = sculpt('Globe', GlobeStrip);
export const GraduationCap = sculpt('GraduationCap', GraduationCapStrip);
export const Info = sculpt('Info', InfoStrip);
export const Layers = sculpt('Layers', LayersStrip);
export const Link2 = sculpt('Link2', Link2Strip);
export const LoaderCircle = sculpt('LoaderCircle', LoaderCircleStrip);
export const LockKeyhole = sculpt('LockKeyhole', LockKeyholeStrip);
export const Mail = sculpt('Mail', MailStrip);
export const Maximize2 = sculpt('Maximize2', Maximize2Strip);
export const Menu = sculpt('Menu', MenuStrip);
export const MessageCircle = sculpt('MessageCircle', MessageCircleStrip);
export const Mic = sculpt('Mic', MicStrip);
export const Minimize2 = sculpt('Minimize2', Minimize2Strip);
export const Moon = sculpt('Moon', MoonStrip);
export const NotebookPen = sculpt('NotebookPen', NotebookPenStrip);
export const PanelLeft = sculpt('PanelLeft', PanelLeftStrip);
export const Pause = sculpt('Pause', PauseStrip);
export const PenLine = sculpt('PenLine', PenLineStrip);
export const Pencil = sculpt('Pencil', PencilStrip);
export const Play = sculpt('Play', PlayStrip);
export const Plus = sculpt('Plus', PlusStrip);
export const RefreshCw = sculpt('RefreshCw', RefreshCwStrip);
export const Reply = sculpt('Reply', ReplyStrip);
export const RotateCcw = sculpt('RotateCcw', RotateCcwStrip);
export const Search = sculpt('Search', SearchStrip);
export const Send = sculpt('Send', SendStrip);
export const Settings2 = sculpt('Settings2', Settings2Strip);
export const ShieldCheck = sculpt('ShieldCheck', ShieldCheckStrip);
export const SlidersHorizontal = sculpt('SlidersHorizontal', SlidersHorizontalStrip);
export const Sparkles = sculpt('Sparkles', SparklesStrip);
export const Square = sculpt('Square', SquareStrip);
export const Sun = sculpt('Sun', SunStrip);
export const ThumbsUp = sculpt('ThumbsUp', ThumbsUpStrip);
export const Trash2 = sculpt('Trash2', Trash2Strip);
export const TriangleAlert = sculpt('TriangleAlert', TriangleAlertStrip);
export const Trophy = sculpt('Trophy', TrophyStrip);
export const Undo2 = sculpt('Undo2', Undo2Strip);
export const UserRound = sculpt('UserRound', UserRoundStrip);
export const Users = sculpt('Users', UsersStrip);
export const Volume2 = sculpt('Volume2', Volume2Strip);
export const X = sculpt('X', XStrip);
export const MoreHorizontal = Ellipsis;

// The studio follows the tray in the Blender file, with one entry per model.
export const GLYPHS = Object.entries({
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Check,
  X,
  Plus,
  Search,
  RotateCcw,
  Clock3,
  CalendarDays,
  CircleHelp,
  PanelLeft,
  Menu,
  Ellipsis,
  LoaderCircle,
  RefreshCw,
  Undo2,
  Reply,
  CheckCheck,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Link2,
  AudioLines,
  Mic,
  Volume2,
  Play,
  Pause,
  Square,
  Mail,
  MessageCircle,
  Send,
  CalendarPlus,
  CalendarCheck,
  BookOpen,
  FilePlus2,
  FileText,
  Files,
  Copy,
  Folder,
  Layers,
  Pencil,
  PenLine,
  NotebookPen,
  Trash2,
  FlaskConical,
  GraduationCap,
  Trophy,
  ChartColumn,
  ThumbsUp,
  UserRound,
  Users,
  Settings2,
  SlidersHorizontal,
  LockKeyhole,
  ShieldCheck,
  Globe,
  Info,
  TriangleAlert,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Sparkles,
}).map(([name, Glyph]) => ({ name, Glyph }));
