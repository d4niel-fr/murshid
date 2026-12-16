"use client";
import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Moon,
  Sun,
  Plus,
  Minus,
  Menu,
  X,
  RotateCcw,
} from "lucide-react";
import { useApp, CompassLogo } from "./ui";
const bot = "/classroom/portrait.webp";
import Classwork from "./Classwork";
import Scene from "./Scene";

import { End, Plans, Demo, Story, Stack, ToggleMotion, Motion } from "./Pages";
import { enter } from "./ui";
import "./classroom.css";
function Mast({ path, choose, night, toggleNight }) {
  const { a, l, update } = useApp(),
    [menu, set] = useState(false);
  useEffect(() => {
    function esc(e) {
      if (e.key === "Escape") set(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className="mast">
      <div className="mastInner">
        <a href="/" aria-label="Murshid" onClick={() => set(false)}>
          <CompassLogo />
        </a>
        <div className={"links " + (menu ? "opened" : "")} role="navigation">
          {[
            ["how", "How it works", "كيف يعمل"],
            ["schools", "For schools", "للمدارس"],
            ["pricing", "Pricing", "الأسعار"],
            ["faq", "FAQ", "أسئلة شائعة"],
          ].map(([id, en, ar]) => (
            <a
              href={id === "how" ? (path === "/" ? "#how" : "/#how") : "/" + id}
              aria-current={path === "/" + id ? "page" : undefined}
              key={id}
              onClick={() => set(false)}
            >
              {l(en, ar)}
            </a>
          ))}
          <a href="/sign-in" className="accountLink">
            {l("Sign in", "تسجيل الدخول")}
          </a>{" "}
          <button
            className="navMobile"
            onClick={() => {
              update({ arabic: !a });
              set(false);
            }}
          >
            {a ? "English" : "العربية"}
          </button>
        </div>
        <div className="mastRight">
          {path === "/" && (
            <button
              className="timeOfDay"
              aria-label={
                night
                  ? l("Switch to day", "الوضع النهاري")
                  : l("Switch to night", "الوضع الليلي")
              }
              onClick={toggleNight}
            >
              {night ? <Sun /> : <Moon />}
            </button>
          )}
          <button className="switchLang" onClick={() => update({ arabic: !a })}>
            {a ? "English" : "العربية"}
          </button>
          <a href="/sign-in" className="accountLink">
            {l("Sign in", "تسجيل الدخول")}
          </a>{" "}
          <button
            className="mButton dark"
            data-testid="hero-demo"
            onClick={choose}
          >
            {l("Try the demo", "جرّب مرشد")}
            <ArrowRight />
          </button>
          <button
            aria-label={l("Menu", "القائمة")}
            aria-expanded={menu}
            className="navMobile"
            onClick={() => set(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </div>
  );
}
function Hero({ enter, kick, K, night }) {
  const { l } = useApp();
  return (
    <section className="poster">
      <Scene night={night} enter={enter} kick={kick} K={K} />
      <div className="bill">
        <h1>
          {l("Homework sorted.", "واجبات منظّمة.")}
          <br />
          {l("Time to be kids.", "ووقت للّعب.")}
        </h1>
        <div className="pitch">
          <p>
            {l(
              "Teachers post homework once. Murshid fits it around tests and training, reminds students when it’s due and keeps feedback with their work.",
              "ينشر المعلّم الواجب مرة واحدة. يجد مرشد وقتًا له بين الاختبارات والتمارين، ويذكّر الطلاب بالتسليم ويعرض ملاحظات المعلّم.",
            )}
          </p>
          <div className="actions">
            <button className="mButton white" onClick={() => location.assign("/demo")}>
              {l("Try the demo", "جرّب مرشد")}
              <ArrowRight />
            </button>
            <button className="mButton yellow" onClick={() => location.assign("#how")}>
              {l("How it works", "كيف يعمل")}
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
function HandsOn({ early, E }) {
  const { l, a } = useApp();
  return (
    <section id="plan" className="feature darkFeature">
      <div className="frame">
        <div className="statement">
          <span className="label">{l("Planning", "التخطيط")}</span>
          <h2>
            {l("Training moved.", "تغيّر التمرين.")}
            <br />
            <em>{l("Now what?", "ماذا الآن؟")}</em>
          </h2>
          <p>
            {early
              ? l(
                  "Economics now fits between training and dinner. Switch back to compare both versions of Monday.",
                  "أصبح واجب الاقتصاد بين التمرين والعشاء. استعد الجدول للمقارنة.",
                )
              : l(
                  "Football starts an hour earlier. Move training to five and see where Murshid puts the worksheet.",
                  "يبدأ تمرين كرة القدم قبل ساعة من موعده. انقله إلى الخامسة وشاهد كيف يعيد مرشد ترتيب الواجب.",
                )}
          </p>
          <button className="mButton yellow" onClick={() => E(!early)}>
            {early
              ? l("Restore the schedule", "استعادة الجدول")
              : l("Move training to 5 pm", "نقل التمرين إلى الخامسة")}
            {early ? <RotateCcw /> : <ArrowRight />}
          </button>
        </div>
        <div className={"agenda " + (early ? "earlier" : "")}>
          <div className="dayHead">
            <span>{l("Monday", "الاثنين")}</span>
            <Motion name="dates" />
          </div>
          <div className="timesheet" aria-live="polite">
            <div className="hours">
              {[3, 4, 5, 6, 7, 8].map((n) => (
                <span key={n}>
                  {n} {l("pm", "م")}
                </span>
              ))}
            </div>
            <div className="calEntry maths">
              <strong>{l("Maths revision", "مراجعة الرياضيات")}</strong>
              <span dir="ltr">3:30 – 4:10</span>
            </div>
            <div className="calEntry econ">
              <strong>{l("Economics worksheet", "واجب الاقتصاد")}</strong>
              <span dir="ltr">{early ? "6:45 – 7:15" : "5:00 – 5:30"}</span>
            </div>
            <div className="calEntry footy">
              <strong>{l("Football training", "تمرين كرة القدم")}</strong>
              <span dir="ltr">{early ? "5:00 – 6:30" : "6:00 – 7:30"}</span>
            </div>
          </div>
          <div className="agentNote">
            <img src={bot} alt="" />
            <p>
              {early
                ? l(
                    "I moved economics to 6:45. You have 15 minutes after training.",
                    "نقلت واجب الاقتصاد إلى ٦:٤٥. لديك ١٥ دقيقة بعد التمرين.",
                  )
                : l(
                    "Your maths midterm is on Wednesday. I’ve kept revision before football.",
                    "اختبار الرياضيات يوم الأربعاء. أبقيت المراجعة قبل التمرين.",
                  )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
function Schools({ enter }) {
  const { l } = useApp(),
    [mins, M] = useState(45);
  const names = [
    l("Mon", "الاثنين"),
    l("Tue", "الثلاثاء"),
    l("Wed", "الأربعاء"),
    l("Thu", "الخميس"),
  ];
  const sample = [
    [40, 90, 50, 15],
    [30, 65, 25, 15],
    [55, 80, 65, 20],
    [60, 60, 35, 30],
    [20, 45, 40, 25],
    [25, 55, 60, 70],
    [15, 40, 20, 75],
    [45, 55, 55, 80],
    [45, 75, 50, 20],
    [65, 90, 70, 45],
    [10, 50, 60, 35],
    [50, 75, 15, 20],
  ];
  const fit = names.map((_, i) => sample.filter((s) => s[i] >= mins).length),
    best = fit.indexOf(Math.max(...fit));
  return (
    <section className="feature schoolFeature" id="schools">
      <div className="frame">
        <div className="statement">
          <span className="label">{l("For schools", "للمدارس")}</span>
          <h2>
            {l("Before you set", "قبل تحديد")}
            <br />
            <em>{l("the deadline.", "موعد التسليم.")}</em>
          </h2>
          <p>
            {l(
              "See when your class has time for homework. Choose an assignment length to compare four days for a fictional class.",
              "اعرف متى يتوفر وقت للواجبات. اختر مدة الواجب لمقارنة أربعة أيام لصف افتراضي.",
            )}
          </p>
          <button className="mButton dark" onClick={() => location.assign("/demo")}>
            {l("Try the demo", "جرّب مرشد")}
            <ArrowRight />
          </button>
        </div>
        <div className="teacherSample">
          <div className="durationTabs">
            {[30, 45, 60].map((n) => (
              <button key={n} aria-pressed={n === mins} onClick={() => M(n)}>
                {n} {l("min", "دقيقة")}
              </button>
            ))}
          </div>
          <div className="classBar">
            {fit.map((x, i) => (
              <div key={i}>
                <div className="barSpace">
                  <div
                    className={i === best ? "best" : ""}
                    style={{ height: (x / 12) * 100 + "%" }}
                  >
                    <span>{x}</span>
                  </div>
                </div>
                <span>{names[i]}</span>
              </div>
            ))}
          </div>
          <p aria-live="polite">
            {l(
              fit[best] +
                " of 12 students have " +
                mins +
                " minutes free on " +
                ["Monday", "Tuesday", "Wednesday", "Thursday"][best] +
                ".",
              fit[best] +
                " من 12 طالبًا لديهم " +
                mins +
                " دقيقة يوم " +
                names[best] +
                ".",
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
function FAQ() {
  const { l } = useApp();

  const questions = [
    [
      l("How does a teacher’s assignment reach me?", "كيف يصلني واجب المعلّم؟"),
      l(
        "At a connected school, your teacher posts the task once. You’ll find it in School and in your plan. Open the assignment to hand in your work and read the feedback.",
        "في المدرسة المرتبطة بمرشد، ينشر المعلّم الواجب مرة واحدة. يظهر في صفحة المدرسة وفي خطتك. افتحه لتسليم العمل وقراءة الملاحظات.",
      ),
    ],
    [
      l(
        "Can I use Murshid if my school hasn’t joined?",
        "هل يمكنني استخدام مرشد إذا لم تنضم مدرستي؟",
      ),
      l(
        "Yes. You can enter your own deadlines, plan revision and practise with flashcards. The teacher portal and class assignments come with the school plan.",
        "نعم. يمكنك إدخال مواعيدك والتخطيط للمراجعة واستخدام البطاقات التعليمية. تتوفر بوابة المعلّم والواجبات الصفية مع خطة المدرسة.",
      ),
    ],
    [
      l("How does AI help me study?", "كيف يساعدني الذكاء الاصطناعي؟"),
      l(
        "Ask Murshid to break a project into steps, explain a difficult concept or fit revision around a test. Check the suggested times and write your own answers.",
        "اطلب من مرشد تقسيم مشروع إلى خطوات أو شرح فكرة صعبة أو تنظيم المراجعة حول اختبار. راجع الأوقات المقترحة واكتب إجاباتك بنفسك.",
      ),
    ],
    [
      l("Can I study in Arabic?", "هل يمكنني الدراسة بالعربية؟"),
      l(
        "Yes. Use the language switch to move between Arabic and English. The reading direction changes with it.",
        "نعم. استخدم زر اللغة للتبديل بين العربية والإنجليزية. يتغيّر اتجاه القراءة تلقائيًا.",
      ),
    ],
    [
      l("Can I explore all three views?", "هل يمكنني تجربة الأدوار الثلاثة؟"),
      l(
        "Choose “View it myself” for a guided tour as a student, teacher or school admin. You can switch roles at the end. Use fictional details in the demo.",
        "اختر «أستكشف بنفسي» لجولة كطالب أو معلّم أو مدير مدرسة. يمكنك تغيير الدور في نهاية الجولة. استخدم بيانات افتراضية.",
      ),
    ],
  ];
  return (
    <>
      <section id="faq" className="faq">
        <h2>
          {l("Questions", "أسئلة")}
          <em>?</em>
        </h2>
        <div>
          {questions.map(([q, r]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
                <Minus />
              </summary>
              <p>{r}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
export default function Landing({ path = "/" }) {
  const { l } = useApp();
  const [night, setNight] = useState(false),
    [kick, K] = useState(false),
    [paused, stop] = useState(false);

  useEffect(() => {
    const landing = document.querySelector(".landing");
    const watcher = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.target.classList.contains("poster"))
            landing.classList.toggle("showControls", !e.isIntersecting);
          else e.target.classList.toggle("visible", e.isIntersecting);
        }),
      { threshold: 0.2 },
    );
    landing
      .querySelectorAll(".poster,.feature")
      .forEach((el) => watcher.observe(el));
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (location.hash === "#demo") {
        location.replace("/demo");
        return;
      }
      const node = document.getElementById(location.hash.slice(1));
      if (node) node.scrollIntoView({ behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <main className="classroom-site" id="main">
      <div
        id="home"
        className={
          "landing " +
          (night ? "night " : "") +
          (paused ? "halt " : "") +
          (path === "/" ? "front" : "insideSite")
        }
      >
        <Mast
          path={path}
          night={night}
          toggleNight={() => setNight(!night)}
          choose={() => window.location.assign("/demo")}
        />
        {path === "/demo" ? (
          <Demo enter={enter} />
        ) : (
          <>
            {path === "/pricing" ? (
              <Plans />
            ) : path === "/schools" ? (
              <div className="forSchool">
                <h1 className="schoolTitle">
                  {l(
                    "Set deadlines your class can meet.",
                    "حدّد مواعيد تناسب صفك.",
                  )}
                </h1>
                <p className="schoolIntro">
                  {l(
                    "Compare workload, assign work and return feedback from the teacher portal. Try a sample class below.",
                    "قارن أعباء الصف وحدد الواجبات وأعد الملاحظات عبر بوابة المعلم. جرّب صفاً افتراضياً أدناه.",
                  )}
                </p>
                <Schools enter={enter} />
                <a className="mButton dark" href="/pricing">
                  {l("See school pricing", "أسعار المدارس")}
                  <ArrowRight />
                </a>
              </div>
            ) : path === "/faq" ? (
              <div className="faqTop">
                <Motion name="bot" />
              </div>
            ) : (
              <>
                <Hero enter={enter} night={night} kick={kick} K={K} />
                <Classwork />

                <Stack>
                  <HandsOn early={kick} E={K} />
                  <Story enter={enter} />
                  <Story enter={enter} extra />
                  <Schools enter={enter} />
                </Stack>
                <div id="pricing" className="nextPlans">
                  <h2>
                    {l(
                      "For one student or a whole school.",
                      "لطالب واحد أو مدرسة كاملة.",
                    )}
                  </h2>
                  <a className="mButton dark" href="/pricing">
                    {l("See pricing", "عرض الأسعار")}
                    <ArrowRight />
                  </a>
                </div>
              </>
            )}
            <aside id="safety">
              <h2>{l("How does Murshid help?", "كيف يساعدك مرشد؟")}</h2>
              <p>
                {l(
                  "Ask the AI study guide to explain a tricky step, quiz you on a chapter or find a gap for revision. You write the answer. Your teacher reviews it.",
                  "اطلب من مرشد شرح خطوة صعبة أو اختبارك في فصل دراسي أو إيجاد وقت للمراجعة. أنت تكتب الإجابة ومعلّمك يراجعها.",
                )}
              </p>
              <a href="/security">
                {l("How Murshid protects students", "كيف يحمي مرشد الطلاب")}
                <ArrowRight />
              </a>
            </aside>
            <FAQ />
            <End />
          </>
        )}
        <ToggleMotion paused={paused} toggle={() => stop(!paused)} />
      </div>
    </main>
  );
}
