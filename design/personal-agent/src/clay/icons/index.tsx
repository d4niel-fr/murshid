import physics from './physics.webp';
import robotics from './robotics.webp';
import chat from './chat.webp';
import today from './today.webp';
import calendar from './calendar.webp';
import tasks from './tasks.webp';
import insights from './insights.webp';
import create from './create.webp';
import files from './files.webp';
import school from './school.webp';
import team from './team.webp';
import college from './college.webp';
import opportunities from './opportunities.webp';
import routine from './routine.webp';
import privacy from './privacy.webp';
import connectors from './connectors.webp';
import help from './help.webp';
import teams from './teams.webp';
import mail from './mail.webp';
import profile from './profile.webp';
import settings from './settings.webp';
import checkins from './checkins.webp';
import travel from './travel.webp';
import study from './study.webp';
import './icons.css';

const icons = {
  physics,
  robotics,
  chat,
  today,
  calendar,
  tasks,
  insights,
  create,
  files,
  school,
  team,
  college,
  opportunities,
  routine,
  privacy,
  connectors,
  help,
  teams,
  mail,
  profile,
  settings,
  checkins,
  travel,
  study,
};

export type ClayIconName = keyof typeof icons;

export const ICON_NAMES = Object.keys(icons) as ClayIconName[];

type ClayIconProps = {
  name: ClayIconName;
  size?: number;
  className?: string;
};

/** Decorative. Give the enclosing control its localized label. */
export function ClayIcon({ name, size = 28, className }: ClayIconProps) {
  return (
    <img
      className={className ? 'clay-icon ' + className : 'clay-icon'}
      data-clay-icon={name}
      src={icons[name]}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
