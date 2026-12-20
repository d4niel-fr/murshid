"use client";
import React, { Suspense, useEffect, useState } from "react";
import {
  ArrowRight,
  Moon,
  Sun,
  Plus,
  Minus,
  Menu,
  X,

} from "lucide-react";
import { useApp, CompassLogo } from "./ui";
const bot = "/classroom/portrait.webp";
import Ways from "./Ways";
import Scene from "./Scene";

import { End, Plans, Demo, ToggleMotion, Motion, Judges } from "./Pages";
import { SignInView } from "@/components/account/sign-in-view";
import { enter } from "./ui";
import "./classroom.css";
export function Mast({ path, night, toggleNight }) {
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
          <a href="/sign-in?next=/workspace" className="accountLink">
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
          <a href="/sign-in?next=/workspace" className="accountLink">
            {l("Sign in", "تسجيل الدخول")}
          </a>{" "}
          <a
            className="mButton dark"
            data-testid="hero-demo"
            href="/demo"
          >
            {l("Try the demo", "جرّب مرشد")}
            <ArrowRight />
          </a>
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
          {l("A manager for", "مدير شخصي")}
          <br />
          {l("every student.", "لكل طالب.")}
        </h1>
        <div className="pitch">
          <p>
            {l(
              "Murshid is your AI agent for school and life. It pulls work from Teams, plans around you and reshuffles your evening when plans change.",
              "مرشد وكيلك الذكي للمدرسة والحياة. يجلب الواجبات من تيمز وينظّم وقتك ويعدّل خطتك كلما تغيّر يومك.",
            )}
          </p>
          <div className="actions">
            <a className="mButton white" href="/demo">
              {l("Try the demo", "جرّب مرشد")}
              <ArrowRight />
            </a>
            <a className="mButton yellow" href="#how">
              {l("How it works", "كيف يعمل")}
              <ArrowRight />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
function FAQ({ school = false }) {
  const { l } = useApp();
  const forSchools = [
    [
      l("What does a school get?", "ماذا تحصل المدرسة؟"),
      l(
        "Every student’s planner, the teacher deadline planner, the supervisor view with follow-ups, and Microsoft Teams sign-in with assignment import. Teachers keep posting work in Teams.",
        "مخطط لكل طالب، ومخطط المواعيد للمعلمين، وواجهة المشرف مع المتابعات، وتسجيل الدخول عبر تيمز مع استيراد الواجبات. يواصل المعلمون نشر الواجبات في تيمز.",
      ),
    ],
    [
      l("What does it cost?", "كم التكلفة؟"),
      l(
        "The School plan is AED 150 per student per year. A pilot can start with one grade, so you can see the effect before a whole-school licence.",
        "خطة المدارس 150 درهمًا للطالب سنويًا. يمكن أن تبدأ التجربة بصف دراسي واحد لترى الأثر قبل ترخيص المدرسة كاملة.",
      ),
    ],
    [
      l("How does setup work?", "كيف يتم الإعداد؟"),
      l(
        "Your IT admin approves Murshid in Microsoft 365 once. Classes, members and published assignments then come in from Teams, so nobody types a class list.",
        "يوافق مسؤول تقنية المعلومات على مرشد في مايكروسوفت 365 مرة واحدة، ثم تُستورد الصفوف والأعضاء والواجبات المنشورة من تيمز دون إدخال يدوي.",
      ),
    ],
    [
      l("What can teachers see about a student?", "ماذا يرى المعلم عن الطالب؟"),
      l(
        "Only what the student chooses to share: how much study time is free each day (capped at three hours), which school work is due, and a check-in request, which stays open until staff follow up. Never their calendar or personal events.",
        "ما يختار الطالب مشاركته فقط: وقت الدراسة المتاح يوميًا بحد أقصى ثلاث ساعات، وحالة تُمسح عند منتصف الليل. لا يرى جدوله أو مناسباته الخاصة.",
      ),
    ],
    [
      l("How are wellbeing concerns handled?", "كيف تُعالج مخاوف الرفاه؟"),
      l(
        "A student can ask for a check-in, and a supervisor records what happened. If a student writes about self-harm or bullying, Murshid answers with UAE helplines and points them to a trusted adult. It never plans around it.",
        "يمكن للطالب طلب متابعة ويسجّل المشرف ما تم. وإذا كتب الطالب عن إيذاء النفس أو التنمر، يرد مرشد بأرقام الدعم في الإمارات ويوجهه إلى شخص بالغ يثق به، ولا يخطط حول ذلك.",
      ),
    ],
  ];

  const students = [
    [
      l("Can my teachers see my plans?", "هل يرى معلّمي خططي؟"),
      l("Your events and study hours stay private. Teachers see school progress. You can share an estimate of how much work fits and, separately, tell staff if you’d like a check-in.", "تظل مناسباتك وساعات دراستك خاصة. يرى المعلم التقدم الدراسي ويمكنك مشاركة تقدير الوقت أو طلب المتابعة بشكل منفصل."),
    ],
    [
      l("Can Murshid sign me up for a competition?", "هل يسجّلني مرشد في المسابقات؟"),
      l(
        "If your school collects registrations in Murshid, you can confirm your place and protect the time in your week. For outside events, Murshid takes you to the organizer. If a team needs a teacher or coach, you’ll see that before you apply.",
        "إذا فتحت مدرستك التسجيل في مرشد، أكّد مشاركتك واحجز الوقت في أسبوعك. للفعاليات الخارجية ينقلك مرشد إلى المنظّم ويخبرك إن كانت المشاركة تتطلّب معلّمًا أو مدرّبًا.",
      ),
    ],
    [
      l("How does a teacher’s assignment reach me?", "كيف يصلني واجب المعلّم؟"),
      l(
        "At a connected school, Murshid reads published Microsoft Teams assignments and finds time for them. Open the original in Teams to submit. Marking something done here only updates your plan.",
        "يجلب مرشد الواجبات المنشورة من تيمز ويخصص لها وقتًا. التسليم في تيمز فقط، وإتمام المهمة هنا يحدّث خطتك.",
      ),
    ],
    [
      l(
        "Can I use Murshid if my school hasn’t joined?",
        "هل يمكنني استخدام مرشد إذا لم تنضم مدرستي؟",
      ),
      l(
        "Yes. Add your deadlines, select a time window and keep your regular activities free. The teacher portal and class assignments come with the school plan.",
        "نعم. يمكنك إدخال مواعيدك والتخطيط للمراجعة وحجز وقت الهوايات. تتوفر بوابة المعلّم والواجبات الصفية مع خطة المدرسة.",
      ),
    ],
    [
      l("Does Murshid teach lessons?", "هل يشرح مرشد الدروس؟"),
      l(
        "No. Your teacher teaches the lesson. Murshid organises the work around it, so you know what to start, when to stop and where to find the material.",
        "لا. يشرح المعلّم الدرس وينظّم مرشد مهامك ومواعيدك وملاحظات المعلّم.",
      ),
    ],
    [
      l("Can I plan in Arabic?", "هل يمكنني التخطيط بالعربية؟"),
      l(
        "Yes. Use the language switch to move between Arabic and English. The reading direction changes with it.",
        "نعم. استخدم زر اللغة للتبديل بين العربية والإنجليزية. يتغيّر اتجاه القراءة تلقائيًا.",
      ),
    ],
    [
      l("Can I explore all three views?", "هل يمكنني تجربة الأدوار الثلاثة؟"),
      l(
        "Open the demo for a guided tour as a student, teacher or supervisor. All three share one fictional sample school, and your changes stay in this browser until you reset the demo.",
        "افتح العرض لجولة كطالب أو معلّم أو مشرف. الأدوار الثلاثة تشترك في مدرسة تجريبية خيالية واحدة، وتبقى تغييراتك في هذا المتصفح حتى تعيد ضبط العرض.",
      ),
    ],
  ];
  const questions = school ? forSchools : students;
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
export default function Landing({ path = "/", demoView = "" }) {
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
        />
        {path === "/demo" ? (
          <Demo view={demoView} />
        ) : path === "/judges" ? (
          <Judges />
        ) : path === "/sign-in" ? (
          <section className="publicPage signInPage">
            <div className="signInIntro">
              <h1>{l("Your week, in one place.", "أسبوعك في مكان واحد.")}</h1>
              <p>
                {l(
                  "Students and teachers at pilot schools sign in with their school Microsoft account. Everyone else can try the full demo right now, no account needed.",
                  "يسجّل طلاب ومعلمو مدارس التجربة الدخول بحساب مايكروسوفت المدرسي. ويمكن لأي شخص آخر تجربة العرض الكامل الآن بلا حساب.",
                )}
              </p>
              <Motion name="study" />
            </div>
            <div className="signInCard">
              <Suspense fallback={<div className="signInWait" />}>
                <SignInView embedded />
              </Suspense>
            </div>
          </section>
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
                    "See how many students have time, what other subjects have due and who has asked for support. Publish in Teams. Personal calendars stay private.",
                    "اطّلع على عدد الطلاب المتفرغين وواجبات المواد الأخرى وطلبات الدعم. انشر في تيمز دون الاطلاع على الجداول الخاصة.",
                  )}
                </p>
                <Ways school />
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
                <Ways />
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
              <h2>{l("What’s left after school?", "ماذا يبقى بعد المدرسة؟")}</h2>
              <p>
                {l(
                  "Time for practice, friends and family. Murshid keeps track of the schoolwork so kids can close the laptop and get on with their day.",
                  "وقت للهوايات والأهل والأصدقاء. يرتّب مرشد العمل المدرسي ليتمكن الأطفال من الاستمتاع بيومهم.",
                )}
              </p>
              <a href="/security">
                {l("How Murshid protects students", "كيف يحمي مرشد الطلاب")}
                <ArrowRight />
              </a>
            </aside>
            <FAQ school={path === "/schools"} />
            <End />
          </>
        )}
        <ToggleMotion paused={paused} toggle={() => stop(!paused)} />
      </div>
    </main>
  );
}

/** The home page's header and footer around another page's content (FAQ, safety, privacy, get Murshid...). */
export function SiteFrame({ path = "", children }) {
  return (
    <main className="classroom-site" id="main">
      <div className="landing insideSite framed">
        <Mast path={path} night={false} toggleNight={() => {}} />
        <div className="frameBody">{children}</div>
        <End />
      </div>
    </main>
  );
}
