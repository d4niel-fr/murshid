import React, { useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  MessageCircle,
  PenLine,
  RotateCcw,
  Send,
  Check,
} from "lucide-react";
import { useApp } from "./ui";
import { Motion } from "./Pages";

export default function Classwork() {
  const { l } = useApp();
  const [step, setStep] = useState(0);
  const steps = [
    [
      l("Assign", "التكليف"),
      l("Ms Thomas", "المعلمة سناء"),
      l("Post assignment", "نشر الواجب"),
      l(
        "Ms Thomas sets a 30-minute English task for Thursday. It goes straight into her students’ plans.",
        "تحدّد المعلمة سناء واجبًا للغة الإنجليزية مدته ٣٠ دقيقة وموعد تسليمه الخميس، فيظهر في خطط طلابها.",
      ),
      BookOpenCheck,
    ],
    [
      l("Plan", "التخطيط"),
      l("Ahamed", "أحمد"),
      l("Start writing", "ابدأ الكتابة"),
      l(
        "Ahamed has a maths exam on Wednesday. Murshid finds half an hour after the exam and before football.",
        "لدى أحمد اختبار رياضيات يوم الأربعاء. يجد مرشد نصف ساعة بعد الاختبار وقبل تمرين كرة القدم.",
      ),
      CalendarDays,
    ],
    [
      l("Submit", "التسليم"),
      l("Ahamed", "أحمد"),
      l("Hand in", "تسليم الواجب"),
      l(
        "Ahamed writes his answer and hands it in. His teacher sees the submission alongside the rest of the class.",
        "يكتب أحمد إجابته ويسلّمها. تظهر لمعلمته مع إجابات بقية الصف.",
      ),
      PenLine,
    ],
    [
      l("Feedback", "الملاحظات"),
      l("Ms Thomas", "المعلمة سناء"),
      l("Replay example", "إعادة المثال"),
      l(
        "Ms Thomas points out what worked and what to improve. Ahamed sees her feedback right beside his answer.",
        "توضّح المعلمة ما أحسن فيه أحمد وما يحتاج إلى تحسينه. تظهر ملاحظاتها بجوار إجابته.",
      ),
      MessageCircle,
    ],
  ];
  const [title, person, next, explain, Icon] = steps[step];
  const prompt = l(
    "Describe a place using two senses.",
    "صِف مكانًا باستخدام حاسّتين.",
  );
  const answer = l(
    "The market smelled of cardamom. Behind me, the coffee grinder hummed.",
    "فاحت رائحة الهيل في السوق. ومن خلفي سمعت أزيز مطحنة القهوة.",
  );
  return (
    <section className="handoff" id="how">
      <div id="product">
        <h2>{l("One assignment, both sides.", "واجب واحد من الجانبين.")}</h2>
        <div className="selector" style={{ "--at": step, "--n": 4 }}>
          {steps.map(([name], i) => (
            <button
              key={i}
              aria-pressed={step === i}
              onClick={() => setStep(i)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className={"lesson phase" + step}>
        <div className="narrator">
          <Motion name="bot" />
          <div className="label">
            {l("Classroom example", "مثال من الصف")} · 0{step + 1} / 04
          </div>
          <p aria-live="polite" key={step}>
            {explain}
          </p>
        </div>
        <div className="paperStack">
          <div className="pagelet">
            <header>
              <span>
                <Icon />
                {person}
              </span>
              <span>{l("Grade 11 · English", "الصف ١١ · الإنجليزية")}</span>
            </header>
            <div key={step} className="exercise">
              <h3>{l("Descriptive writing", "الكتابة الوصفية")}</h3>
              {step === 0 ? (
                <>
                  <p>{prompt}</p>
                  <div className="due">
                    <CalendarDays />
                    {l("Due Thursday · 30 min", "التسليم الخميس · ٣٠ دقيقة")}
                  </div>
                </>
              ) : step === 1 ? (
                <div className="slots">
                  {[
                    [l("Maths exam", "اختبار الرياضيات"), "09:00"],
                    [
                      l("English assignment", "واجب الإنجليزية"),
                      "16:00 – 16:30",
                    ],
                    [l("Football", "كرة القدم"), "17:00"],
                  ].map(([event, time]) => (
                    <div key={time}>
                      {event}
                      <bdi>{time}</bdi>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {step === 2 && <p>{prompt}</p>}
                  <p className="written">{answer}</p>
                  {step === 3 && (
                    <p className="note">
                      <Check />
                      {l(
                        "I can hear the market. Try a more specific word than “smelled” to bring out the scent.",
                        "أستطيع سماع السوق. أضف صفة لرائحة الهيل حتى يسهل تخيّلها.",
                      )}
                    </p>
                  )}
                </>
              )}
            </div>
            <button
              className="mButton dark"
              onClick={() => setStep((step + 1) % 4)}
            >
              {next}
              {step === 3 ? (
                <RotateCcw />
              ) : step === 2 ? (
                <Send />
              ) : (
                <ArrowRight />
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
