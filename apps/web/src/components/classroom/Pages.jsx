import React, { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  RotateCcw,
  Minus,
  Pause,
  Play,
} from "lucide-react";
import { useApp, CompassLogo } from "./ui";
import { GUIDE_KEY } from "@murshid/design/learning";
import { PRICES } from "@/lib/site";
const pic = (n) => "/classroom/" + n + ".webp";
export function Motion({ name }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current,
      media = matchMedia("(prefers-reduced-motion: reduce)");
    let timer,
      visible = false,
      i = 0;
    function play() {
      clearInterval(timer);
      if (media.matches || !visible || document.hidden || el.closest(".halt"))
        return;
      timer = setInterval(() => {
        el.style.backgroundPosition =
          ((i % 8) * 100) / 7 + "% " + Math.floor(i / 8) * 20 + "%";
        i = (i + 1) % 48;
      }, 100);
    }
    const eye = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      play();
    });
    eye.observe(el);
    const controls = new MutationObserver(play);
    controls.observe(el.closest(".landing"), {
      attributes: true,
      attributeFilter: ["class"],
    });
    media.addEventListener("change", play);
    document.addEventListener("visibilitychange", play);
    return () => {
      clearInterval(timer);
      eye.disconnect();
      controls.disconnect();
      media.removeEventListener("change", play);
      document.removeEventListener("visibilitychange", play);
    };
  }, [name]);
  return (
    <div
      className="kinetic"
      aria-hidden="true"
      ref={ref}
      style={{
        "--moving": "url(" + pic(name + "-motion") + ")",
        "--still": "url(" + pic(name) + ")",
      }}
    />
  );
}
export function ToggleMotion({ paused, toggle }) {
  const { l } = useApp();
  return (
    <button
      className="toggleMotion"
      onClick={toggle}
      aria-label={
        paused
          ? l("Play illustrations", "تشغيل الرسوم")
          : l("Pause illustrations", "إيقاف الرسوم")
      }
    >
      {paused ? <Play /> : <Pause />}
    </button>
  );
}
export function Stack({ children }) {
  const box = useRef();
  useEffect(() => {
    const cards = [...box.current.children];
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    const measure = () => {
      for (const card of cards)
        card.style.top =
          Math.min(72, innerHeight - card.offsetHeight - 14) + "px";
    };
    function paint() {
      frame = 0;
      cards.slice(0, -1).forEach((card, i) => {
        const cover = Math.min(
          1,
          Math.max(
            0,
            (innerHeight - cards[i + 1].getBoundingClientRect().top) /
              (innerHeight - 72),
          ),
        );
        card.style.transform = media.matches
          ? "none"
          : "scale(" + (1 - 0.032 * cover * cover) + ")";
        card.inert = cover >= 0.998 && !media.matches;
        card.style.opacity = media.matches
          ? "1"
          : Math.min(1, (1 - cover) * 10);
      });
    }
    function load() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    const obs = new ResizeObserver(() => {
      measure();
      load();
    });
    cards.forEach((c) => obs.observe(c));
    window.addEventListener("scroll", load, { passive: true });
    window.addEventListener("resize", measure);
    media.addEventListener("change", load);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", load);
      window.removeEventListener("resize", measure);
      media.removeEventListener("change", load);
    };
  }, []);
  return (
    <div ref={box} className="deck">
      {children}
    </div>
  );
}
export function Story({ extra = false, enter }) {
  const { l } = useApp(),
    [back, turn] = useState(false);
  return (
    <section className={"feature " + (extra ? "extras" : "studyStory")}>
      <div className="frame">
        <div className="statement">
          <span className="label">
            {extra ? l("Opportunities", "الفرص") : l("Revision", "المراجعة")}
          </span>
          <h2>
            {extra ? l("Beyond the", "خارج") : l("Ten minutes", "عشر دقائق")}{" "}
            <em>
              {extra
                ? l("classroom.", "الفصل.")
                : l("to practise.", "للتدريب.")}
            </em>
          </h2>
          <p>
            {extra
              ? l(
                  "Ahamed wants to pitch an idea at Friday’s student showcase. He can bookmark the event and add time to rehearse before the deadline.",
                  "يريد أحمد عرض فكرته يوم الجمعة. يمكنه حفظ الفرصة وتخصيص وقت للتدريب قبل الموعد.",
                )
              : l(
                  "There’s a gap before training. Ahamed opens his maths cards, tries a question from memory and checks the answer.",
                  "قبل التمرين يفتح أحمد بطاقات الرياضيات ويحاول الحل من الذاكرة ثم يتحقق من إجابته.",
                )}
          </p>
          <button
            className="mButton dark"
            onClick={() => enter(0, extra ? 4 : 2)}
          >
            {extra
              ? l("Browse opportunities", "تصفح الفرص")
              : l("Open study room", "افتح غرفة الدراسة")}
            <ArrowRight />
          </button>
        </div>
        <div className="exhibit">
          <Motion name={extra ? "balance" : "study"} />
          {extra ? (
            <div className="showTicket">
              <span>
                {l("Fri", "الجمعة")}
                <b>18</b>
              </span>
              <div>
                {l("Student venture showcase", "معرض المشاريع الطلابية")}
                <small>
                  {l(
                    "Rehearse a 90-second pitch",
                    "تدرّب على عرض لمدة ٩٠ ثانية",
                  )}
                </small>
              </div>
            </div>
          ) : (
            <button
              className="flip"
              onClick={() => turn(!back)}
              aria-pressed={back}
            >
              <span key={String(back)}>
                {back
                  ? "x² + C"
                  : l("What is the integral of 2x?", "ما تكامل 2x؟")}
              </span>
              <small>
                {back
                  ? l("Show question", "عرض السؤال")
                  : l("Reveal answer", "عرض الإجابة")}
                <RotateCcw />
              </small>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
const roles = ["student", "teacher", "admin"];
const callAddress =
  process.env.NEXT_PUBLIC_CALL_EMAIL || "hello@murshid.example";

function CallRequest() {
  const { l } = useApp();
  const [draft, setDraft] = useState("");
  function prepare(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const body = l(
      `Hello Murshid,

I'd like to arrange a walkthrough for ${fields.get("school")}.
Please contact ${fields.get("name")} at ${fields.get("email")}.
Preferred time and time zone — ${fields.get("time") || "Flexible"}`,
      `مرحبًا مرشد،
أرغب في جولة تعريفية لمدرسة ${fields.get("school")}.
الاسم ${fields.get("name")}
البريد ${fields.get("email")}
الوقت ${fields.get("time") || "مرن"}`,
    );
    setDraft(
      "mailto:" +
        callAddress +
        "?subject=" +
        encodeURIComponent(
          l("Murshid school walkthrough", "جولة تعريفية بمرشد"),
        ) +
        "&body=" +
        encodeURIComponent(body),
    );
  }
  return (
    <form
      className="call-form"
      onSubmit={prepare}
      onChange={() => setDraft("")}
    >
      <label>
        {l("Your name", "اسمك")}
        <input required maxLength={80} name="name" autoComplete="name" />
      </label>
      <label>
        {l("Work email", "بريد العمل")}
        <input
          type="email"
          required
          maxLength={140}
          name="email"
          autoComplete="email"
        />
      </label>
      <label>
        {l("School or organisation", "المدرسة أو المؤسسة")}
        <input
          required
          maxLength={120}
          name="school"
          autoComplete="organization"
        />
      </label>
      <label>
        {l(
          "Best time and time zone (optional)",
          "الوقت والمنطقة الزمنية (اختياري)",
        )}
        <input maxLength={100} name="time" />
      </label>
      <p>
        {callAddress.endsWith(".example")
          ? l(
              "Preview only. This temporary address cannot receive email. Use sample details.",
              "للتجربة فقط. العنوان المؤقت لا يستقبل البريد. استخدم بيانات افتراضية.",
            )
          : l(
              "Send the draft from your email app. The team will confirm a time by email.",
              "أرسل المسودة من تطبيق البريد لتحديد وقت المكالمة.",
            )}
      </p>
      {draft ? (
        <a className="mButton dark" href={draft}>
          {l("Open email draft", "افتح مسودة البريد")} <ArrowRight />
        </a>
      ) : (
        <button type="submit" className="mButton dark">
          {l("Prepare request", "جهز الطلب")} <ArrowRight />
        </button>
      )}
    </form>
  );
}
export function Demo({ enter }) {
  const { l } = useApp();
  const [view, choose] = useState("");
  const started = useRef(false);
  const start = (i) => {
    try {
      sessionStorage.setItem(GUIDE_KEY, roles[i]);
    } catch {}
    enter(i);
  };
  useEffect(() => {
    function sync() {
      const query = new URLSearchParams(location.search);
      const view = query.get("view");
      choose(view === "self" || view === "call" ? view : "");
      const i = roles.indexOf(query.get("role"));
      if (i !== -1 && view === "self" && !started.current) {
        started.current = true;
        history.replaceState(null, "", "/demo?view=self");
        start(i);
      }
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function navigate(to) {
    history.pushState(null, "", to ? "/demo?view=" + to : "/demo");
    choose(to);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (!view)
    return (
      <section className="publicPage demos">
        <h1>{l("Meet Murshid.", "تعرّف إلى مرشد.")}</h1>
        <p>
          {l(
            "Walk through a school day with Murshid, or arrange a conversation with our team.",
            "استكشف يومًا دراسيًا مع مرشد أو تحدث إلى فريقنا.",
          )}
        </p>
        <div className="tiers demo-choice">
          <button className="pick wash1" onClick={() => navigate("call")}>
            <Motion name="dates" />
            <strong>
              {l("Request a call", "اطلب مكالمة")}
              <ArrowRight />
            </strong>
            <p>
              {l(
                "Tell us about your school and when you’d like to talk.",
                "عرّفنا بمدرستك والوقت الذي يناسبك.",
              )}
            </p>
          </button>
          <button className="pick wash0" onClick={() => navigate("self")}>
            <Motion name="bot" />
            <strong>
              {l("View it myself", "أستكشف بنفسي")}
              <ArrowRight />
            </strong>
            <p>
              {l(
                "Follow Murshid through the student, teacher and school dashboards.",
                "دع مرشد يرافقك في لوحات الطالب والمعلم والمدرسة.",
              )}
            </p>
          </button>
        </div>
      </section>
    );
  return (
    <section className="publicPage demos">
      <button className="back-demo" onClick={() => navigate("")}>
        {l("← Both options", "الخياران ←")}
      </button>
      <h1>
        {view === "call"
          ? l("Request a call", "اطلب مكالمة")
          : l("Where shall we start?", "من أين نبدأ؟")}
      </h1>
      <p>
        {view === "call"
          ? l(
              "For school teams and adult visitors.",
              "لفرق المدارس والزوار البالغين.",
            )
          : l(
              "Pick a role. I’ll point out what you can do with a fictional class.",
              "اختر دورك وسأشرح لك ما يمكنك فعله مع صف افتراضي.",
            )}
      </p>
      {view === "call" ? (
        <CallRequest />
      ) : (
        <div className="tiers">
          {[
            [
              l("Student", "طالب"),
              l(
                "Plan Ahamed’s week around his midterm and training.",
                "رتّب أسبوع أحمد حول اختباراته وتمارينه.",
              ),
              "study",
            ],
            [
              l("Teacher", "معلم"),
              l(
                "Find a deadline that works for your class and post an assignment.",
                "اختر موعدًا مناسبًا للصف وانشر واجبًا.",
              ),
              "dates",
            ],
            [
              l("School admin", "إدارة المدرسة"),
              l(
                "Spot a busy grade and find a lighter day for homework.",
                "اكتشف الصفوف المثقلة بالواجبات واختر يومًا أخف.",
              ),
              "run",
            ],
          ].map(([role, desc, obj], i) => (
            <button
              key={role}
              className={"pick wash" + i}
              onClick={() => start(i)}
            >
              <Motion name={obj} />
              <strong>
                {role}
                <ArrowRight />
              </strong>
              <p>{desc}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
function Estimate() {
  const { l, a } = useApp(),
    [students, count] = useState(100);
  const formatter = new Intl.NumberFormat(a ? "ar-AE" : "en-GB");
  return (
    <div className="estimate">
      <div>
        <h2>
          {l("What would a school year cost?", "كم تكلف السنة الدراسية؟")}
        </h2>
        <p>
          {l(
            "Estimate the yearly cost at AED 150 per student.",
            "احسب التكلفة السنوية على أساس ١٥٠ درهمًا لكل طالب.",
          )}
        </p>
        <label htmlFor="seats">
          {l("Students", "عدد الطلاب")}
          <b>{formatter.format(students)}</b>
        </label>
        <input
          id="seats"
          type="range"
          min="1"
          max="1000"
          value={students}
          onChange={(e) => count(Number(e.target.value))}
        />
      </div>
      <div className="sum">
        <Motion name="run" />
        <output htmlFor="seats">
          {l("AED ", "درهم ")}
          {formatter.format(students * PRICES.schoolPerStudent)}
        </output>
        <small>{l("per school year", "للسنة الدراسية")}</small>
      </div>
    </div>
  );
}
export function Plans() {
  const { l } = useApp(),
    [annual, A] = useState(true),
    [more, show] = useState(false);
  const plans = [
    [
      l("Demo", "التجربة"),
      "bot",
      0,
      l("Free to explore", "تجربة مجانية"),
      l("Try the demo", "جرّب مرشد"),
      "/demo",
      l("One sample school", "مدرسة افتراضية"),
      l("Try all three roles", "جرّب الأدوار الثلاثة"),
      l("Save on this device", "احفظ على هذا الجهاز"),
    ],
    [
      l("Single", "الفردية"),
      "study",
      annual ? PRICES.singleYearly : PRICES.singleMonthly,
      annual ? l("per year", "سنويًا") : l("per month", "شهريًا"),
      l("Get Single", "اختر الخطة الفردية"),
      "/checkout?plan=single&billing=" + (annual ? "yearly" : "monthly"),
      l("One student", "طالب واحد"),
      l("Personal weekly planner", "مخطط أسبوعي شخصي"),
      l("Notes and revision cards", "ملاحظات وبطاقات مراجعة"),
      l("Focus sessions", "جلسات تركيز"),
    ],
    [
      l("School", "المدرسة"),
      "dates",
      PRICES.schoolPerStudent,
      l("per student, per year", "للطالب سنويًا"),
      l("Book a school pilot", "احجز تجربة للمدرسة"),
      "/survey",
      l("Annual school licence", "رخصة مدرسية سنوية"),
      l("Everything in Single", "كل مزايا الخطة الفردية"),
      l("Class workload previews", "معاينة أعباء الصف"),
      l("Assignments and attendance", "الواجبات والحضور"),
    ],
  ];
  return (
    <section className="publicPage plans">
      <h1>
        {l("Plans for families", "خطط للعائلات")}
        <br />
        {l("and schools.", "والمدارس.")}
      </h1>
      <div className="selector" style={{ "--n": 2, "--at": +annual }}>
        {[l("Monthly", "شهري"), l("Yearly", "سنوي")].map((s, i) => (
          <button key={s} aria-pressed={+annual === i} onClick={() => A(!!i)}>
            {s}
          </button>
        ))}
      </div>
      <div className="tiers">
        {plans.map(([name, obj, num, term, cta, to, usage, ...features], i) => (
          <article className={"tier t" + i} key={i}>
            <h2>{name}</h2>
            <Motion name={obj} />
            <div className="tierBody">
              <div aria-live="polite">
                <div className="price">
                  <small>{l("AED", "درهم")}</small> <b key={num}>{num}</b>
                </div>
                {term}
              </div>
              <div className="usage">{usage}</div>
              <a href={to} className="mButton dark">
                {cta}
                <ArrowRight />
              </a>
              <ul>
                {features.map((s) => (
                  <li key={s}>
                    <Check />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
      <p>
        {l(
          "Single is for one student. Schools pay per student each year and get a separate teacher portal.",
          "الخطة الفردية لطالب واحد. تدفع المدارس عن كل طالب سنويًا وتحصل على بوابة للمعلمين.",
        )}
      </p>
      <button
        className="compare"
        onClick={() => show(!more)}
        aria-expanded={more}
      >
        {l("Compare plans", "مقارنة الخطط")}
        <ChevronDown />
      </button>
      {more && (
        <table className="matrix">
          <thead>
            <tr>
              <th>{l("Features", "الميزات")}</th>
              {plans.map((p) => (
                <th key={p[0]}>{p[0]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              [l("Weekly planner", "المخطط الأسبوعي"), 1, 1, 1],
              [l("Study room", "غرفة الدراسة"), 1, 1, 1],
              [l("Saved to an account", "حفظ في حساب"), 0, 1, 1],
              [l("Teacher tools", "أدوات المعلم"), 2, 0, 1],
              [l("School administration", "إدارة المدرسة"), 2, 0, 1],
            ].map(([label, ...row]) => (
              <tr key={label}>
                <th>{label}</th>
                {row.map((v, i) => (
                  <td key={i}>
                    {v === 2 ? (
                      l("Sample", "مثال")
                    ) : v ? (
                      <Check aria-label={l("Included", "متاح")} />
                    ) : (
                      <Minus aria-label={l("Unavailable", "غير متاح")} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Estimate />
    </section>
  );
}
export function End() {
  const { l } = useApp();
  return (
    <footer className="closeOut">
      <Motion name="bot" />
      <h2>{l("Take a tour of your school day.", "استكشف يومك الدراسي.")}</h2>
      <a className="mButton yellow" href="/demo">
        {l("Try the demo", "جرّب مرشد")}
        <ArrowRight />
      </a>
      <div className="bottomNav">
        <a href="/">
          <CompassLogo />
        </a>
        <a href="/schools">{l("For schools", "للمدارس")}</a>
        <a href="/pricing">{l("Pricing", "الأسعار")}</a>
        <a href="/faq">{l("FAQ", "أسئلة شائعة")}</a>
        <a href="/sign-in">{l("Sign in", "تسجيل الدخول")}</a>
      </div>
      <div className="moreLinks">
        <a href="/features">{l("Study tools", "أدوات الدراسة")}</a>
        <a href="/how-it-works">{l("How it works", "كيف يعمل")}</a>
        <a href="/security">{l("Safety and security", "الأمان")}</a>
        <a href="/privacy">{l("Privacy", "الخصوصية")}</a>
        <a href="/judges">{l("For judges", "لجنة التحكيم")}</a>
        <a href="/welcome">{l("Get Murshid", "احصل على مرشد")}</a>
        <a href="/survey">{l("Book a school pilot", "احجز تجربة للمدرسة")}</a>
      </div>
    </footer>
  );
}
