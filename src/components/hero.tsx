"use client";

import { useCallback, useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { ChevronDown, Map as MapIcon, ClipboardList, Terminal } from "lucide-react";
import { CodeRain } from "@/components/fx/backgrounds";
import { useTypewriter } from "@/hooks/use-typewriter";

const TYPE_PHRASES = [
  'console.log("هر روز یک قدم به هدف نزدیک‌تر");',
  'while (alive) { learn(); practice(); build(); }',
  'const future = await dream("برنامه‌نویس");',
  'if (tired) { rest(); continue(); }',
];

const CUBE_FACES = [
  { label: "</>", transform: "translateZ(70px)" },
  { label: "{ }", transform: "rotateY(180deg) translateZ(70px)" },
  { label: ";", transform: "rotateY(90deg) translateZ(70px)" },
  { label: "=>", transform: "rotateY(-90deg) translateZ(70px)" },
  { label: "( )", transform: "rotateX(90deg) translateZ(70px)" },
  { label: "[ ]", transform: "rotateX(-90deg) translateZ(70px)" },
];

const EDITOR_LINES = [
  { text: "// مسیر یادگیری من", className: "text-emerald-400/80" },
  { text: "const journey = {", className: "text-sky-300" },
  { text: "  start: \"مفاهیم پایه\",", className: "text-violet-300" },
  { text: "  fuel: \"کنجکاوی و پشتکار\",", className: "text-violet-300" },
  { text: "  goal: \"خلق ایده‌های دیجیتال\",", className: "text-violet-300" },
  { text: "};", className: "text-sky-300" },
  { text: "", className: "" },
  { text: "journey.begin(); // شروع شد", className: "text-cyan-300" },
];

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function Hero() {
  const typed = useTypewriter(TYPE_PHRASES);
  const reduceMotion = useReducedMotion();

  /* پارالاکس ملایم با حرکت ماوس */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });
  const cubeRotX = useTransform(sy, [-0.5, 0.5], [10, -10]);
  const cubeRotY = useTransform(sx, [-0.5, 0.5], [-12, 12]);
  const floatShiftX = useTransform(sx, [-0.5, 0.5], [10, -10]);
  const floatShiftY = useTransform(sy, [-0.5, 0.5], [8, -8]);

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (reduceMotion) return;
      const rect = e.currentTarget.getBoundingClientRect();
      mx.set((e.clientX - rect.left) / rect.width - 0.5);
      my.set((e.clientY - rect.top) / rect.height - 0.5);
    },
    [mx, my, reduceMotion]
  );

  useEffect(() => {
    if (!reduceMotion) return;
    mx.set(0);
    my.set(0);
  }, [reduceMotion, mx, my]);

  return (
    <section
      id="home"
      onMouseMove={onMouseMove}
      className="relative min-h-screen flex flex-col justify-center overflow-hidden"
      aria-label="معرفی"
    >
      {/* پس‌زمینه */}
      <div className="absolute inset-0 bg-grid" aria-hidden="true" />
      <CodeRain />
      <div className="absolute -top-32 -start-24 size-[420px] rounded-full bg-[#8b5cf6]/20 blur-[110px] animate-drift" aria-hidden="true" />
      <div className="absolute bottom-0 -end-24 size-[380px] rounded-full bg-[#22d3ee]/14 blur-[110px] animate-drift [animation-delay:-8s]" aria-hidden="true" />

      <div className="relative z-10 mx-auto max-w-6xl w-full px-4 sm:px-6 pt-32 pb-20 grid lg:grid-cols-2 gap-14 lg:gap-8 items-center">
        {/* متن معرفی */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-start gap-6">
          <motion.h1
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="text-4xl sm:text-5xl xl:text-6xl font-black leading-[1.25] tracking-tight"
          >
            مسیر من در{" "}
            <span className="text-gradient">دنیای برنامه‌نویسی</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="text-base sm:text-lg text-muted-foreground max-w-xl leading-8"
          >
            از یادگیری مفاهیم پایه تا خلق ایده‌های دیجیتال؛ اینجا کل مسیر،
            تمرین‌ها، پروژه‌ها و دستاوردهای من به‌صورت زنده و تعاملی ثبت می‌شود.
          </motion.p>

          {/* خط تایپ‌شونده */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            dir="ltr"
            className="w-full max-w-xl rounded-xl glass px-4 py-3 font-mono text-[13px] sm:text-sm text-cyan-300/90 flex items-center gap-1 h-12 overflow-hidden"
            aria-live="polite"
          >
            <Terminal className="size-4 shrink-0 text-brand-soft" aria-hidden="true" />
            <span className="text-emerald-400/90">$&nbsp;</span>
            <span className="truncate">{typed}</span>
            <span className="animate-caret inline-block w-[7px] h-[15px] bg-cyan-300/80 ms-0.5" aria-hidden="true" />
          </motion.div>

          {/* دکمه‌ها */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.5 }}
            className="flex flex-wrap items-center justify-center lg:justify-start gap-3 mt-1"
          >
            <button
              type="button"
              onClick={() => scrollToId("reports")}
              className="group inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] px-6 h-12 text-sm font-bold text-white shadow-[0_10px_30px_-8px_rgba(139,92,246,0.7)] hover:shadow-[0_14px_36px_-8px_rgba(34,211,238,0.6)] hover:-translate-y-0.5 active:scale-95 transition-all"
            >
              <ClipboardList className="size-4.5 transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
              مشاهده گزارش کار
            </button>
            <button
              type="button"
              onClick={() => scrollToId("roadmap")}
              className="inline-flex items-center gap-2 rounded-2xl glass px-6 h-12 text-sm font-bold hover:border-brand-500/50 hover:text-foreground hover:-translate-y-0.5 active:scale-95 transition-all text-muted-foreground"
            >
              <MapIcon className="size-4.5" aria-hidden="true" />
              مسیر یادگیری من
            </button>
          </motion.div>
        </div>

        {/* المان سه‌بعدی + پنجره کد */}
        <div className="relative flex flex-col items-center gap-10">
          {/* مکعب سه‌بعدی */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ perspective: "900px" }}
            className="relative size-[170px] sm:size-[210px] mt-2"
            aria-hidden="true"
          >
            <motion.div
              style={{ rotateX: cubeRotX, rotateY: cubeRotY }}
              className="size-full [transform-style:preserve-3d]"
            >
              <div className="animate-cube size-full [transform-style:preserve-3d]">
                {CUBE_FACES.map((face) => (
                  <div
                    key={face.label}
                    style={{ transform: face.transform }}
                    className="absolute inset-0 m-auto size-[120px] sm:size-[140px] rounded-2xl glass-strong border border-brand-500/30 flex items-center justify-center font-mono text-2xl sm:text-3xl font-bold text-gradient shadow-[inset_0_0_30px_rgba(139,92,246,0.12)]"
                  >
                    {face.label}
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>

          {/* پنجره ادیتور */}
          <motion.div
            style={{ x: floatShiftX, y: floatShiftY }}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
            dir="ltr"
            className="w-full max-w-md rounded-2xl overflow-hidden glass-strong shadow-[0_30px_80px_-30px_rgba(139,92,246,0.5)]"
          >
            <div className="flex items-center gap-2 px-4 h-10 border-b border-white/8 bg-white/[0.03]">
              <span className="size-3 rounded-full bg-[#ff5f57]/90" aria-hidden="true" />
              <span className="size-3 rounded-full bg-[#febc2e]/90" aria-hidden="true" />
              <span className="size-3 rounded-full bg-[#28c840]/90" aria-hidden="true" />
              <span className="ms-3 font-mono text-[11px] text-muted-foreground">journey.js</span>
              <span className="ms-auto font-mono text-[10px] text-brand-soft/80">UTF-8</span>
            </div>
            <div className="px-5 py-4 font-mono text-[12.5px] leading-7 text-start">
              {EDITOR_LINES.map((line, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 + i * 0.14, duration: 0.3 }}
                  className="flex gap-4"
                >
                  <span className="w-4 text-end text-white/25 select-none">{i + 1}</span>
                  <span className={line.className}>{line.text || "\u00A0"}</span>
                </motion.div>
              ))}
              <div className="flex gap-4">
                <span className="w-4 text-end text-white/25 select-none">{EDITOR_LINES.length + 1}</span>
                <span className="animate-caret inline-block w-[7px] h-[15px] bg-cyan-300/80" aria-hidden="true" />
              </div>
            </div>
          </motion.div>

          {/* چیپ‌های شناور */}
          <motion.span
            style={{ x: floatShiftX, y: floatShiftY }}
            className="absolute -top-2 end-2 sm:end-6 rounded-xl glass px-3.5 py-2 text-[11px] font-mono text-cyan-300 animate-float hidden sm:block"
            aria-hidden="true"
          >
            {"git commit -m \"پیشرفت جدید\""}
          </motion.span>
          <motion.span
            style={{ x: floatShiftX, y: floatShiftY }}
            className="absolute bottom-24 -start-1 sm:start-0 rounded-xl glass px-3.5 py-2 text-[11px] font-mono text-violet-300 animate-float [animation-delay:-3s] hidden sm:block"
            aria-hidden="true"
          >
            {"npm run learn"}
          </motion.span>
        </div>
      </div>

      {/* نشانگر اسکرول */}
      <motion.button
        type="button"
        onClick={() => scrollToId("dashboard")}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.6 }}
        className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
        aria-label="رفتن به داشبورد"
      >
        <span className="text-[11px]">اسکرول کنید</span>
        <motion.span
          animate={reduceMotion ? {} : { y: [0, 7, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <ChevronDown className="size-5" aria-hidden="true" />
        </motion.span>
      </motion.button>
    </section>
  );
}
