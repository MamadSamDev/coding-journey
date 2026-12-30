"use client";

import { useEffect, useState } from "react";

interface TypewriterOptions {
  typingSpeed?: number;
  deletingSpeed?: number;
  pauseTime?: number;
  startDelay?: number;
}

/** افکت تایپ و پاک‌شدن حرف‌به‌حرف روی چند عبارت چرخشی */
export function useTypewriter(
  phrases: string[],
  {
    typingSpeed = 65,
    deletingSpeed = 30,
    pauseTime = 1800,
    startDelay = 400,
  }: TypewriterOptions = {}
): string {
  const [text, setText] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phase, setPhase] = useState<"delay" | "typing" | "pausing" | "deleting">("delay");

  useEffect(() => {
    if (phrases.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const current = phrases[phraseIndex % phrases.length];

    if (phase === "delay") {
      timer = setTimeout(() => setPhase("typing"), startDelay);
    } else if (phase === "typing") {
      if (text.length < current.length) {
        timer = setTimeout(() => setText(current.slice(0, text.length + 1)), typingSpeed);
      } else {
        /* پایان عبارت: مکث و سپس پاک‌کردن */
        timer = setTimeout(() => setPhase("pausing"), pauseTime);
      }
    } else if (phase === "pausing") {
      timer = setTimeout(() => setPhase("deleting"), 60);
    } else {
      if (text.length > 0) {
        timer = setTimeout(() => setText(current.slice(0, text.length - 1)), deletingSpeed);
      } else {
        /* رفتن به عبارت بعدی */
        timer = setTimeout(() => {
          setPhraseIndex((i) => (i + 1) % phrases.length);
          setPhase("typing");
        }, 80);
      }
    }

    return () => clearTimeout(timer);
  }, [phase, text, phraseIndex, phrases, typingSpeed, deletingSpeed, pauseTime, startDelay]);

  return text;
}
