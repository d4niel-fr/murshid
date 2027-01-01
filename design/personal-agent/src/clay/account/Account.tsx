import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  validHandle,
  type CalendarData,
} from '../../../../../supabase/functions/personal-planner/calendar';
import { Mascot } from '../Mascot';
import { ClayButton } from '../controls';
import { ArrowRight, Eye, EyeOff } from '../glyphs';
import { WelcomeBar, type WelcomeProps } from '../welcome/WelcomeBar';
import type { AccountScreen } from '../welcome/routes';
import { account, fault } from './api';
import { Personal } from './Personal';
import './account.css';

type Props = WelcomeProps & {
  page: AccountScreen;
  membership: (active: boolean) => void;
  go: (p: AccountScreen, replace?: boolean) => void;
};
export function Account(props: Props) {
  const { page, go, l, ar, variant, light, home, membership } = props;
  const signup = page === 'signup';
  const activePage = useRef(page);
  activePage.current = page;
  const [checking, check] = useState(true);
  const [profile, profileSet] = useState<CalendarData>();
  const [logoutPending, signingOut] = useState(false);
  const [problem, report] = useState('');
  const [busy, working] = useState(false);
  const [visible, show] = useState(false);
  const [attempt, retry] = useState(0);
  const channel = useRef<BroadcastChannel | undefined>(undefined);
  const mounted = useRef(true);
  const signing = useRef(false);
  const access = useRef<AbortController | undefined>(undefined);
  const clear = () => {
    membership(false);
    profileSet(undefined);
    signingOut(false);
    working(false);
    show(false);
    check(false);
  };
  useEffect(() => {
    mounted.current = true;
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('murshid:accounts');
      channel.current.onmessage = () => {
        access.current?.abort();
        clear();
        report('');
        check(true);
        retry((n) => n + 1);
      };
    }
    return () => {
      mounted.current = false;
      access.current?.abort();
      channel.current?.close();
    };
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    access.current = ctrl;
    check(true);
    account({ action: 'read' }, ctrl.signal)
      .then((snapshot) => {
        if (!ctrl.signal.aborted) {
          membership(true);
          profileSet(snapshot);
          report('');
          go('account', true);
        }
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        profileSet(undefined);
        if (e.message === 'signed_out') {
          membership(false);
          if (activePage.current === 'account') go('login', true);
        } else report(fault(e, l));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) check(false);
      });
    return () => ctrl.abort();
  }, [attempt]);
  function expire(e: unknown) {
    clear();
    report(fault(e, l));
    go('login', true);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signing.current || busy || checking) return;
    const data = new FormData(event.currentTarget),
      handle = String(data.get('handle')).trim().toLowerCase(),
      password = String(data.get('password'));
    if (!validHandle(handle))
      return report(
        l(
          'Start with a letter. Use 4–24 English letters, numbers or underscores.',
          'ابدأ بحرف واستخدم ٤ إلى ٢٤ من الأحرف الإنجليزية والأرقام والشرطة السفلية.',
        ),
      );
    if (!password.trim() || password.length < 10 || new TextEncoder().encode(password).length > 72)
      return report(
        l(
          'Use at least 10 characters and at most 72 bytes.',
          'استخدم ١٠ أحرف على الأقل و٧٢ بايت كحد أقصى.',
        ),
      );
    signing.current = true;
    working(true);
    report('');
    const ctrl = new AbortController();
    access.current = ctrl;
    try {
      const snapshot = await account(
        { action: signup ? 'register' : 'login', handle, password },
        ctrl.signal,
      );
      if (!mounted.current || ctrl.signal.aborted) return;
      membership(true);
      profileSet(snapshot);
      show(false);
      channel.current?.postMessage('changed');
      go('account', true);
    } catch (e) {
      if (mounted.current && !ctrl.signal.aborted) report(fault(e, l));
    } finally {
      signing.current = false;
      if (mounted.current) working(false);
    }
  }
  async function logout() {
    if (logoutPending) return;
    signingOut(true);
    try {
      await account({ action: 'logout' });
      channel.current?.postMessage('changed');
      if (mounted.current) {
        clear();
        report('');
        go('login', true);
      }
    } catch (e) {
      if (mounted.current) {
        clear();
        report(
          l(
            'Couldn’t confirm sign-out. Check your connection and retry.',
            'لم يتأكد تسجيل الخروج. تحقّق من اتصالك وحاول مجدّدًا.',
          ),
        );
        go('login', true);
        retry((n) => n + 1);
      }
    }
  }
  if (!checking && profile && page === 'account')
    return (
      <Personal
        key={profile.handle}
        {...props}
        initial={profile}
        expire={expire}
        logout={logout}
        logoutPending={logoutPending}
      />
    );
  const title = signup ? l('Create your account', 'أنشئ حسابك') : l('Welcome back', 'أهلًا بعودتك');
  return (
    <main
      className="clay-app murshid-tour account-page"
      dir={ar ? 'rtl' : 'ltr'}
      data-theme={light ? 'light' : 'dark'}
    >
      <WelcomeBar {...props} touring compact />
      {checking || page === 'account' ? (
        <section className="account-status" role="status">
          <Mascot size={80} mood="checking" variant={variant} />
          {checking ? (
            l('Opening your planner…', 'جارٍ فتح مخططك…')
          ) : (
            <>
              <p>{problem}</p>
              <ClayButton onClick={() => retry((a) => a + 1)}>{l('Try again', 'أعد المحاولة')}</ClayButton>
            </>
          )}
        </section>
      ) : (
        <form key={page} className="account-form" onSubmit={submit} method="post">
          <Mascot variant={variant} size={88} mood={busy ? 'checking' : 'idle'} />
          <h1>{title}</h1>
          <p>
            {signup
              ? l(
                  'Start with an empty calendar. Only plans you approve are saved to your account.',
                  'ابدأ بتقويم فارغ. لا يُحفَظ في حسابك إلا ما توافق عليه.',
                )
              : l(
                  'Log in to your personal planner. Your calendar picks up where you left off.',
                  'سجّل الدخول إلى مخططك الشخصي للعودة إلى تقويمك.',
                )}
          </p>
          <label htmlFor="account-name">{l('Username', 'اسم المستخدم')}</label>
          <input
            dir="ltr"
            autoCapitalize="none"
            spellCheck={false}
            id="account-name"
            type="text"
            autoComplete="username"
            name="handle"
            required
            maxLength={24}
            minLength={4}
            aria-describedby={signup ? 'handle-note' : undefined}
            disabled={busy}
          />
          {signup && (
            <small id="handle-note">
              {l(
                '4–24 letters, numbers or underscores. Use a nickname.',
                '٤–٢٤ من الأحرف الإنجليزية أو الأرقام أو الشرطة السفلية. استخدم اسمًا مستعارًا.',
              )}
            </small>
          )}
          <label htmlFor="account-password">{l('Password', 'كلمة المرور')}</label>
          <div className="password-entry">
            <input
              id="account-password"
              type={visible ? 'text' : 'password'}
              name="password"
              dir="ltr"
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={10}
              maxLength={72}
              required
              disabled={busy}
            />
            <button
              type="button"
              onClick={() => show(!visible)}
              aria-label={
                visible ? l('Hide password', 'إخفاء كلمة المرور') : l('Show password', 'إظهار كلمة المرور')
              }
            >
              {visible ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {signup && (
            <small>
              {l(
                'At least 10 characters. Save your password somewhere safe. There’s no email reset.',
                '١٠ أحرف على الأقل. احفظ كلمة المرور في مكان آمن. لا تتوفر استعادتها بالبريد.',
              )}
            </small>
          )}
          {problem && (
            <div className="account-warning" role="alert">
              {problem}
            </div>
          )}
          <ClayButton
            type="submit"
            disabled={busy}
            icon={<ArrowRight className="next" tone="graphite" size={18} />}
          >
            {busy
              ? l('One moment…', 'لحظة…')
              : signup
                ? l('Create account', 'إنشاء حساب')
                : l('Log in', 'تسجيل الدخول')}
          </ClayButton>
          <div className="account-switch">
            {signup ? l('Already have an account?', 'لديك حساب؟') : l('New to Murshid?', 'مستخدم جديد؟')}{' '}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                show(false);
                report('');
                go(signup ? 'login' : 'signup', true);
              }}
            >
              {signup ? l('Log in', 'تسجيل الدخول') : l('Create account', 'إنشاء حساب')}
            </button>
          </div>
          <button type="button" className="account-home" onClick={home} disabled={busy}>
            {l('Back to Murshid', 'العودة إلى مرشد')}
          </button>
        </form>
      )}
    </main>
  );
}
