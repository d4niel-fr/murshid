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
import { PRICES } from "@/lib/site";
const pic = (n) => "/classroom/" + n + ".webp";
export function Motion({ name }) {
  const ref = useRef();
  const fresh = ["bag","bell","pin","notes","print","scope","cup","basketball"].includes(name);
  useEffect(() => {
    const el = ref.current,
      media = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    // The flipbook itself runs in CSS (see .kinetic). Here we only decide when it plays,
    // so off-screen and paused illustrations cost nothing.
    function play() {
      el.classList.toggle(
        "playing",
        !media.matches && visible && !document.hidden && !el.closest(".halt"),
      );
    }
    const eye = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        play();
      },
      { rootMargin: "120px 0px" },
    );
    eye.observe(el);
    const host = el.closest(".landing");
    const controls = new MutationObserver(play);
    if (host)
      controls.observe(host, {
        attributes: true,
        attributeFilter: ["class"],
      });
    media.addEventListener("change", play);
    document.addEventListener("visibilitychange", play);
    return () => {
      eye.disconnect();
      controls.disconnect();
      media.removeEventListener("change", play);
      document.removeEventListener("visibilitychange", play);
    };
  }, [name]);
  return (
    <div
      className={fresh ? "kinetic newObject" : "kinetic"}
      aria-hidden="true"
      ref={ref}
      style={{
        "--moving": "url(" + pic(name + (fresh ? "-loop" : "-motion")) + ")",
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
export function Demo({ view }) {
  const { l } = useApp();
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
          <a className="pick wash1" href="/demo?view=call">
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
          </a>
          <a className="pick wash0" href="/demo?view=self">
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
          </a>
        </div>
      </section>
    );
  return (
    <section className="publicPage demos">
      <a className="back-demo" href="/demo">
        {l("← Both options", "الخياران ←")}
      </a>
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
              "Step into a sample school with a full week of classes and deadlines. Try a change of plans, then switch roles to see what stays private. Your changes stay on this device.",
              "ادخل مدرسة نموذجية فيها أسبوع كامل من الحصص والمواعيد. غيّر خططك ثم بدّل الدور لترى ما يبقى خاصاً. تبقى تغييراتك على هذا الجهاز.",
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
                "Dinner plans changed? Watch your work move around them.",
                "تغيّر موعد العشاء؟ شاهد كيف تتغير خطتك.",
              ),
              "study",
            ],
            [
              l("Teacher", "معلم"),
              l(
                "Compare due dates for a class, a team or one student before posting in Teams.",
                "قارن مواعيد الصف أو المجموعة أو الطالب قبل النشر في تيمز.",
              ),
              "dates",
            ],
            [
              l("Supervisor", "المشرف"),
              l(
                "Assign teachers, check progress and follow up on requests for help.",
                "أسند الصفوف للمعلمين وراجع التقدم وتابع طلبات الدعم.",
              ),
              "run",
            ],
          ].map(([role, desc, obj], i) => (
            <a
              key={role}
              className={"pick wash" + i}
              href={"/demo/" + roles[i] + "?tour=1"}
            >
              <Motion name={obj} />
              <strong>
                {role}
                <ArrowRight />
              </strong>
              <p>{desc}</p>
            </a>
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
      l("One shared workspace", "مساحة مشتركة"),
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
      l("Personal planner with Ask Murshid", "مخطط شخصي مع «اسأل مرشد»"),
      l("Materials and deadlines", "مواد ومواعيد"),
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
              [l("Deadline tracking", "متابعة المواعيد"), 1, 1, 1],
              [l("Saved to an account", "حفظ في حساب"), 0, 1, 1],
              [l("Teacher tools", "أدوات المعلم"), 2, 0, 1],
              [l("School administration", "إدارة المدرسة"), 2, 0, 1],
            ].map(([label, ...row]) => (
              <tr key={label}>
                <th>{label}</th>
                {row.map((v, i) => (
                  <td key={i}>
                    {v === 2 ? (
                      l("On device", "على الجهاز")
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
        <a href="/sign-in?next=/workspace">{l("Sign in", "تسجيل الدخول")}</a>
      </div>
      <div className="moreLinks">
        <a href="/features">{l("Schoolwork", "المهام المدرسية")}</a>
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
/** /judges: a five-minute route through the three demo roles and the staff portal. */
export function Judges() {
  const { l } = useApp();
  const roles = [
    {
      wash: "wash0",
      pic: "study",
      role: l("Student · Aisha", "الطالبة · عائشة"),
      href: "/demo/student?tour=1",
      go: l("Open Aisha’s day", "افتح يوم عائشة"),
      steps: [
        l("Her evening is already planned around a family dinner, with football twice a week.", "مساؤها مخطط حول عشاء العائلة، مع التمرين مرتين في الأسبوع."),
        l("Tap Ask Murshid and type “Dinner tomorrow at 6 pm”. Watch tomorrow’s plan move around it.", "اضغط «اسأل مرشد» واكتب «عشاء غدا الساعة 6 مساء» وشاهد خطة الغد تتغير."),
        l("Mark a task done, then open Explore for matched opportunities.", "علّم مهمة كمنجزة ثم افتح «استكشف» للفرص المناسبة."),
      ],
    },
    {
      wash: "wash1",
      pic: "dates",
      role: l("Teacher · Dr. George", "المعلمة · د. جورج"),
      href: "/demo/teacher?tour=1",
      go: l("Open the deadline planner", "افتح مخطط المواعيد"),
      steps: [
        l("See which day most of 11B can fit new work, before you post it in Teams.", "اعرف اليوم الذي يناسب أغلب طلاب 11B قبل النشر في تيمز."),
        l("Switch the audience to Lab group A, or to one student.", "غيّر الفئة إلى مجموعة المختبر أ أو إلى طالب واحد."),
        l("Students’ calendars never appear. Teachers see only how much time is free, capped at three hours a day.", "لا تظهر تقويمات الطلاب، بل الوقت المتاح فقط وبحد أقصى ثلاث ساعات يوميًا."),
      ],
    },
    {
      wash: "wash2",
      pic: "run",
      role: l("Supervisor", "المشرف"),
      href: "/demo/admin?tour=1",
      go: l("Open the school overview", "افتح نظرة المدرسة"),
      steps: [
        l("Noor asked for a check-in today. Open her row and record a follow-up.", "طلبت نور متابعة اليوم. افتح صفها وسجّل متابعة."),
        l("Reassign a class to another teacher in Class allocation.", "أسند صفًا لمعلم آخر من «إسناد الصفوف»."),
        l("Then look at the staff portal. It has its own sample students, from Grade 5 to Grade 11, so names differ from this class.", "ثم اطّلع على بوابة الموظفين. لها طلابها التجريبيون من الصف 5 إلى 11، لذا تختلف الأسماء عن هذا الصف."),
      ],
    },
  ];
  return (
    <section className="publicPage demos judgesPage">
      <h1>{l("Try Murshid in five minutes.", "جرّب مرشد في خمس دقائق.")}</h1>
      <p>
        {l(
          "No sign-up. Everyone here is fictional, and your changes stay in this browser. The three views show one Grade 11 class at the same school from different seats.",
          "بلا تسجيل. كل من هنا شخصيات خيالية، وتبقى تغييراتك في هذا المتصفح. تعرض الواجهات الثلاث صفًا واحدًا من الصف الحادي عشر في المدرسة نفسها من مقاعد مختلفة.",
        )}
      </p>
      <div className="tiers">
        {roles.map((r) => (
          <div className={"pick " + r.wash} key={r.href}>
            <Motion name={r.pic} />
            <strong>{r.role}</strong>
            <ol className="judgeSteps">
              {r.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <a className="mButton dark" href={r.href}>
              {r.go}
              <ArrowRight />
            </a>
          </div>
        ))}
      </div>
      <div className="judgeMore">
        <a className="mButton white" href="/admin">
          {l("Staff portal (separate sample data)", "بوابة الموظفين (بيانات تجريبية منفصلة)")}
          <ArrowRight />
        </a>
        <a className="mButton white" href="/security">
          {l("How students are protected", "كيف نحمي الطلاب")}
          <ArrowRight />
        </a>
      </div>
    </section>
  );
}
