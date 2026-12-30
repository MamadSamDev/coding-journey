"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  BookOpen,
  ListChecks,
  FolderCheck,
  Activity,
  Gauge,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { computeStats } from "@/lib/stats";
import { useCountUp } from "@/hooks/use-count-up";
import { faNum, formatJalaliLong, isoToDate, persianDow, shiftISO, todayISO, WEEKDAYS_SHORT } from "@/lib/jalaali";
import { SectionHeading } from "@/components/shared/section-heading";
import { STATUS_STYLES } from "@/components/shared/ui-bits";
import { STATUS_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

const RING_RADIUS = 56;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  gradient,
  delay,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: number;
  hint: string;
  gradient: string;
  delay: number;
}) {
  const { ref, value: animated } = useCountUp(value);
  return (
    <motion.div
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, delay }}
      className="glass card-hover rounded-2xl p-5 sm:p-6 relative overflow-hidden"
    >
      <div
        className={cn(
          "absolute -top-10 -end-10 size-28 rounded-full blur-2xl opacity-25",
          gradient
        )}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span ref={ref} className="text-3xl sm:text-4xl font-black tracking-tight">
            {faNum(animated)}
          </span>
        </div>
        <span
          className={cn(
            "size-11 rounded-xl flex items-center justify-center text-white shrink-0",
            gradient
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground/80">{hint}</p>
    </motion.div>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const reduceMotion = useReducedMotion();
  const targetOffset = RING_CIRC * (1 - percent / 100);
  return (
    <div className="relative size-[150px]" role="img" aria-label={`پیشرفت کلی یادگیری ${faNum(percent)} درصد`}>
      <svg viewBox="0 0 140 140" className="size-full -rotate-90">
        <defs>
          <linearGradient id="ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r={RING_RADIUS} fill="none" stroke="currentColor" strokeWidth="11" className="text-foreground/8" />
        <motion.circle
          cx="70"
          cy="70"
          r={RING_RADIUS}
          fill="none"
          stroke="url(#ring-grad)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={RING_CIRC}
          initial={reduceMotion ? { strokeDashoffset: targetOffset } : { strokeDashoffset: RING_CIRC }}
          whileInView={{ strokeDashoffset: targetOffset }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <span className="text-3xl font-black">{faNum(percent)}٪</span>
        <span className="text-[11px] text-muted-foreground">پیشرفت کلی</span>
      </div>
    </div>
  );
}

function StatusBars({
  completed,
  inProgress,
  planned,
  total,
}: {
  completed: number;
  inProgress: number;
  planned: number;
  total: number;
}) {
  const rows = [
    { key: "completed" as const, value: completed, color: "from-emerald-400 to-teal-400" },
    { key: "in-progress" as const, value: inProgress, color: "from-amber-400 to-orange-400" },
    { key: "planned" as const, value: planned, color: "from-sky-400 to-cyan-400" },
  ];
  return (
    <div className="flex flex-col gap-3 w-full">
      {rows.map((row) => (
        <div key={row.key} className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{STATUS_LABEL[row.key]}</span>
            <span className="font-bold">{faNum(row.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-foreground/8 overflow-hidden" role="presentation">
            <motion.div
              className={cn("h-full rounded-full bg-gradient-to-l", row.color)}
              initial={{ width: 0 }}
              whileInView={{ width: `${total === 0 ? 0 : (row.value / total) * 100}%` }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

const HEAT_LEVELS = [
  "bg-foreground/6",
  "bg-[#8b5cf6]/25",
  "bg-[#8b5cf6]/45",
  "bg-[#8b5cf6]/65 shadow-[0_0_6px_rgba(139,92,246,0.5)]",
  "bg-[#22d3ee]/70 shadow-[0_0_8px_rgba(34,211,238,0.55)]",
];

function ActivityHeatmap({ byDate }: { byDate: Map<string, number> }) {
  const weeks = useMemo(() => {
    const today = todayISO();
    const dow = persianDow(isoToDate(today));
    const currentWeekStart = shiftISO(today, -dow);
    const result: string[][] = [];
    for (let w = 11; w >= 0; w--) {
      const weekStart = shiftISO(currentWeekStart, -w * 7);
      const week: string[] = [];
      for (let d = 0; d < 7; d++) {
        week.push(shiftISO(weekStart, d));
      }
      result.push(week);
    }
    return result;
  }, []);

  const levelOf = (count: number) => {
    if (count <= 0) return 0;
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count <= 4) return 3;
    return 4;
  };

  return (
    <div className="flex flex-col gap-3 w-full" dir="rtl">
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <div className="flex flex-col gap-1 shrink-0 justify-between py-0.5" aria-hidden="true">
          {WEEKDAYS_SHORT.map((d) => (
            <span key={d} className="text-[10px] text-muted-foreground leading-none h-4 flex items-center">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-rows-7 grid-flow-col gap-1" role="img" aria-label="نقشه حرارتی فعالیت روزانه">
          {weeks.map((week, wi) =>
            week.map((iso, di) => {
              const count = byDate.get(iso) ?? 0;
              const isFuture = iso > todayISO();
              return (
                <span
                  key={`${wi}-${di}`}
                  title={
                    isFuture
                      ? "روزهای آینده"
                      : `${formatJalaliLong(iso)} — ${count > 0 ? `${faNum(count)} گزارش` : "بدون گزارش"}`
                  }
                  className={cn(
                    "size-4 rounded-[5px] transition-colors",
                    isFuture ? "bg-foreground/3" : HEAT_LEVELS[levelOf(count)]
                  )}
                />
              );
            })
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 text-[10px] text-muted-foreground justify-end">
        <span>کمتر</span>
        {HEAT_LEVELS.map((c, i) => (
          <span key={i} className={cn("size-3 rounded-[4px]", c)} />
        ))}
        <span>بیشتر</span>
      </div>
    </div>
  );
}

export function Dashboard() {
  const reports = useAppStore((s) => s.reports);
  const stats = useMemo(() => computeStats(reports), [reports]);

  const byDate = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of reports) {
      /* روز استراحت فعالیت محسوب نمی‌شود و نقشهٔ حرارتی را روشن نمی‌کند */
      if (r.type === "rest") continue;
      m.set(r.date, (m.get(r.date) ?? 0) + 1);
    }
    return m;
  }, [reports]);

  return (
    <section id="dashboard" className="relative py-24 scroll-mt-24 overflow-hidden" aria-label="داشبورد گزارش کار">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          icon={Gauge}
          eyebrow="داشبورد"
          title="نگاه کلی به مسیر یادگیری"
          description="آمار زنده‌ای که با هر گزارش جدید، ویرایش یا حذف، به‌صورت خودکار به‌روز می‌شود."
        />

        {/* کارت‌های آماری */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            icon={CalendarDays}
            label="روزهای فعالیت"
            value={stats.activityDays}
            hint="تعداد روزهای ثبت گزارش"
            gradient="bg-gradient-to-br from-[#8b5cf6] to-[#a78bfa]"
            delay={0}
          />
          <StatCard
            icon={BookOpen}
            label="مباحث یادگرفته‌شده"
            value={stats.topicsCount}
            hint="از موضوعات متمایز"
            gradient="bg-gradient-to-br from-[#22d3ee] to-[#38bdf8]"
            delay={0.08}
          />
          <StatCard
            icon={ListChecks}
            label="تمرین‌های انجام‌شده"
            value={stats.exercisesDone}
            hint="تمرین‌های تکمیل‌شده"
            gradient="bg-gradient-to-br from-[#f472b6] to-[#fb7185]"
            delay={0.16}
          />
          <StatCard
            icon={FolderCheck}
            label="پروژه‌های تکمیل‌شده"
            value={stats.projectsDone}
            hint="پروژه‌های به پایان رسیده"
            gradient="bg-gradient-to-br from-[#34d399] to-[#2dd4bf]"
            delay={0.24}
          />
        </div>

        {/* حلقه پیشرفت + نقشه حرارتی */}
        <div className="mt-4 sm:mt-5 grid lg:grid-cols-5 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55 }}
            className="glass rounded-2xl p-6 lg:col-span-2 flex flex-col items-center gap-5"
          >
            <ProgressRing percent={stats.overallProgress} />
            <StatusBars
              completed={stats.completedCount}
              inProgress={stats.inProgressCount}
              planned={stats.plannedCount}
              total={reports.length}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="glass rounded-2xl p-6 lg:col-span-3 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Activity className="size-4 text-brand-soft" aria-hidden="true" />
                فعالیت ۱۲ هفته اخیر
              </h3>
              <span className="text-[11px] text-muted-foreground">
                {faNum(stats.reportsCount)} گزارش ثبت‌شده
              </span>
            </div>
            <div className="flex-1 flex items-center">
              <ActivityHeatmap byDate={byDate} />
            </div>
            <p className="text-[11px] text-muted-foreground leading-5">
              هر خانه یک روز را نشان می‌دهد؛ شدت رنگ برابر تعداد گزارش‌های همان روز است.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
