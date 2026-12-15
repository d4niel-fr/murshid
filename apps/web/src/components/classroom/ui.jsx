import { useApp as useMurshid } from "@/components/providers/app-provider";
import { openStudent, TEACHER_DEMO_URL, ADMIN_DEMO_URL } from "@/lib/demo";

export function useApp() {
  const { locale, tx, setPrefs } = useMurshid();
  return {
    a: locale === "ar",
    l: tx,
    update: ({ arabic }) => setPrefs({ locale: arabic ? "ar" : "en" }),
  };
}

export function enter(role, section) {
  if (role === 1) window.location.assign(TEACHER_DEMO_URL);
  else if (role === 2) window.location.assign(ADMIN_DEMO_URL);
  else
    openStudent(
      { 2: "/app/study", 4: "/app/opportunities" }[section] || "/app",
    );
}
export function CompassLogo() {
  return (
    <span className="mLogo" dir="ltr">
      <span className="mCompass">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1.8 13.76 7.75 19.21 4.79 16.25 10.24 22.2 12 16.25 13.76 19.21 19.21 13.76 16.25 12 22.2 10.24 16.25 4.79 19.21 7.75 13.76 1.8 12 7.75 10.24 4.79 4.79 10.24 7.75Z" />
          <circle cx="12" cy="12" r="2.1" />
        </svg>
      </span>
      <span>
        Murshid
        <span className="inks">
          <i />
          <i />
          <i />
        </span>
      </span>
    </span>
  );
}
