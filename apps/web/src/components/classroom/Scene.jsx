import React, { useRef, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useApp } from "./ui";

export default function Scene({ enter, kick, K, night }) {
  const { l } = useApp(),
    canvas = useRef(),
    engine = useRef(),
    [hello, say] = useState(false);
  const [paused, stop] = useState(false);
  useEffect(() => {
    stop(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  const prefs = useRef({ night, paused });
  useEffect(() => {
    prefs.current = { night, paused };
  }, [night, paused]);
  useEffect(() => {
    if (!hello) return;
    const timer = setTimeout(() => say(false), 2300);
    return () => clearTimeout(timer);
  }, [hello]);
  useEffect(() => {
    let closed = false;
    import("./machine")
      .then(({ buildMachine }) => {
        if (closed) return;
        engine.current = buildMachine(canvas.current, prefs.current.paused);
        engine.current.night(prefs.current.night);
        canvas.current.classList.add("ready");
      })
      .catch(() => {
        /* The static render and all actions remain available. */
      });
    return () => {
      closed = true;
      engine.current?.dispose();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.night(night);
  }, [night]);
  useEffect(() => {
    engine.current?.pause(paused);
  }, [paused]);
  function aim(e) {
    const b = canvas.current.getBoundingClientRect();
    const x = ((e.clientX - b.x) / b.width) * 2 - 1,
      y = ((e.clientY - b.y) / b.height) * 2 - 1;
    engine.current?.aim(x, y, x < -0.29 ? 0 : 1);
  }
  return (
    <div
      className="landscape"
      dir="ltr"
      onPointerMove={aim}
      onPointerLeave={() => engine.current?.leave()}
    >
      <div className="world">
        <canvas ref={canvas} aria-hidden="true" />
        <button
          className="spot studySpot"
          aria-label={l("Plan my schoolwork", "نظّم واجباتي")}
          onClick={() => enter(0, 2)}
        />
        <button
          className="spot starSpot"
          aria-label={l("Meet Murshid", "تعرّف على مرشد")}
          onClick={() => {
            engine.current?.greet();
            say(true);
          }}
        >
          {hello && <span>{l("Ahlan!", "أهلاً!")}</span>}
        </button>
        <button
          className="spot sportsSpot"
          aria-label={l("Change training time", "تغيير موعد التمرين")}
          onClick={() => {
            K(!kick);
            document.getElementById("way-6")?.scrollIntoView();
            document.querySelector("#way-6 .tryWay")?.click();
          }}
        />
      </div>
      <button
        className="pauseScene"
        aria-label={
          paused
            ? l("Play animation", "تشغيل الحركة")
            : l("Pause animation", "إيقاف الحركة")
        }
        onClick={() => stop(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  );
}
