import type { Localise, Role } from '../../Presence';
import type { MascotVariant } from '../Mascot';
import { Moon, Sun, ArrowRight } from '../glyphs';
import { ClayIcon } from '../icons';

export type WelcomeProps = {
  ar: boolean;
  l: Localise;
  light: boolean;
  variant: MascotVariant;
  toggle: () => void;
  lang: () => void;
  home: () => void;
  chat: (role?: Role) => void;
  login?: () => void;
  signedIn?: boolean;
  signup?: () => void;
};

export function WelcomeBar({
  l,
  ar,
  light,
  toggle,
  lang,
  home,
  chat,
  touring = false,
  compact = false,
  login,
  signedIn = false,
}: WelcomeProps & { touring?: boolean; compact?: boolean }) {
  const theme = light ? l('Dark mode', 'الوضع الداكن') : l('Light mode', 'الوضع الفاتح');
  return (
    <header className="welcome-bar">
      <button
        className="welcome-name"
        onClick={home}
        aria-label={l('Murshid home', 'الصفحة الرئيسية لمرشد')}
      >
        <ClayIcon name="chat" size={39} />
        {l('Murshid', 'مرشد')}
      </button>
      {!touring && (
        <nav aria-label={l('About Murshid', 'عن مرشد')}>
          <a href="#how">{l('How it works', 'كيف يعمل')}</a>
          <a href="#school">{l('For schools', 'للمدارس')}</a>
          <a href="#faq">{l('FAQ', 'الأسئلة الشائعة')}</a>
        </nav>
      )}
      <div className="welcome-actions">
        <button className="welcome-language" lang={ar ? 'en' : 'ar'} onClick={lang}>
          {ar ? 'English' : 'العربية'}
        </button>
        <button className="welcome-mode" title={theme} aria-label={theme} onClick={toggle}>
          {light ? <Moon size={21} /> : <Sun size={21} />}
        </button>
        {!compact && (
          <button className="welcome-open" onClick={login ?? (() => chat())}>
            {login
              ? signedIn
                ? l('My planner', 'مخططي')
                : l('Log in', 'تسجيل الدخول')
              : l('Try it yourself', 'جرّبه بنفسك')}{' '}
            <ArrowRight size={17} className="next" tone={light ? 'ivory' : 'graphite'} />
          </button>
        )}
      </div>
    </header>
  );
}
