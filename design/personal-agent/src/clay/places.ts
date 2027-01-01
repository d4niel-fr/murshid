import type { Role, Localise } from '../Presence';
import type { Panel } from '../Sheets';
export type StudentPlace =
  | 'today'
  | 'insights'
  | 'create'
  | 'files'
  | 'school'
  | 'team'
  | 'college'
  | 'opportunities'
  | 'routine'
  | 'connectors'
  | 'cv'
  | 'week-file';
export type Place = Panel | StudentPlace | 'search' | 'history' | 'support' | 'profile' | 'chat' | 'new';
export type View = Exclude<Place, 'chat' | 'new' | 'history' | 'profile'>;
export type Locale = { ar: boolean; l: Localise };
export type Location = { id: Place; label: string; description?: string };
const labels: Record<Place, [string, string]> = {
  chat: ['Murshid', 'مرشد'],
  new: ['New chat', 'محادثة جديدة'],
  history: ['Chats', 'المحادثات'],
  search: ['Search', 'بحث'],
  today: ['Today', 'اليوم'],
  week: ['Calendar', 'التقويم'],
  assignments: ['Tasks', 'المهام'],
  insights: ['Insights', 'تحليلات'],
  create: ['Create', 'إنشاء'],
  files: ['Files', 'ملفاتي'],
  school: ['School', 'المدرسة'],
  team: ['Team', 'الفريق'],
  college: ['College', 'الجامعات'],
  opportunities: ['Opportunities', 'الفرص'],
  routine: ['Daily routine', 'روتيني اليومي'],
  connectors: ['Connectors', 'المصادر'],
  cv: ['Build a CV', 'إنشاء سيرة ذاتية'],
  'week-file': ['Study plan', 'خطة المذاكرة'],
  guide: ['Guide', 'الدليل'],
  access: ['Manage connectors', 'إدارة المصادر'],
  classes: ['Classes', 'الصفوف'],
  support: ['Check-ins', 'طلبات المتابعة'],
  settings: ['Settings', 'الإعدادات'],
  profile: ['Profile, role and language', 'الملف الشخصي واللغة'],
  reset: ['Start over', 'إعادة البدء'],
  sharing: ['Sharing', 'المشاركة'],
  teacher: ['Draft for Teams', 'مسودة تيمز'],
  browse: ['Menu', 'القائمة'],
  sources: ['What I checked', 'ما راجعته'],
  tools: ['Planning tools', 'أدوات التخطيط'],
  details: ['Review the plan', 'مراجعة الخطة'],
  estimate: ['Adjust the report', 'تعديل التقرير'],
};
export const placeLabel = (id: Place, ar: boolean) => labels[id][ar ? 1 : 0];
export function destinations(role: Role): Place[] {
  if (role === 'student')
    return [
      'chat',
      'today',
      'week',
      'assignments',
      'insights',
      'create',
      'files',
      'school',
      'team',
      'college',
      'opportunities',
      'routine',
      'sharing',
      'connectors',
      'guide',
      'settings',
      'reset',
    ];
  if (role === 'teacher') return ['chat', 'classes', 'teacher', 'support', 'guide', 'settings', 'reset'];
  return ['chat', 'classes', 'access', 'support', 'guide', 'settings', 'reset'];
}
export type SidebarProps = {
  ar: boolean;
  role: Role;
  active: Place;
  compact: boolean;
  onCompact: () => void;
  navigate: (place: Place) => void;
  openCount: number;
  mobile?: boolean;
  onClose?: () => void;
};
