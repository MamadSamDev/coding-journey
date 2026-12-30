"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  CalendarCheck,
  FolderCheck,
  Footprints,
  ListChecks,
  FileStack,
  Milestone,
  Lock,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { useAppStore } from "@/lib/store";
import { computeStats } from "@/lib/stats";
import { faNum } from "@/lib/jalaali";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface BadgeDef {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  unlocked: boolean;
}

function BadgeCard({ badge, index }: { badge: BadgeDef; index: number }) {
  const Icon = badge.icon;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 18 }}
      whileInView={{ opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.06, 0.4), type: "spring", stiffness: 160, damping: 18 }}
      className={cn(
        "glass card-hover rounded-2xl p-5 flex flex-col items-center text-center gap-3 relative overflow-hidden",
        badge.unlocked
          ? "border-brand-500/40 shadow-[0_10px_36px_-14px_rgba(139,92,246,0.5)]"
          : "opacity-70"
      )}
    >
      {badge.unlocked && (
        <div className="absolute -top-8 -start-8 size-24 rounded-full bg-gradient-to-br from-[#8b5cf6]/30 to-[#22d3ee]/30 blur-xl" aria-hidden="true" />
      )}
      <span
        className={cn(
          "relative size-14 rounded-2xl flex items-center justify-center border transition-colors",
          badge.unlocked
            ? "bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] text-white border-transparent shadow-[0_8px_24px_-6px_rgba(139,92,246,0.7)]"
            : "bg-foreground/6 text-muted-foreground border-white/10"
        )}
      >
        {badge.unlocked ? (
          <Icon className="size-6" aria-hidden="true" />
        ) : (
          <Lock className="size-5" aria-hidden="true" />
        )}
      </span>
      <div>
        <h3 className="font-bold text-sm flex items-center justify-center gap-1.5">
          {badge.title}
          {badge.unlocked && <Sparkles className="size-3.5 text-brand-soft" aria-hidden="true" />}
        </h3>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          {badge.unlocked ? "به دست آمد!" : badge.description}
        </p>
      </div>
      {badge.unlocked && (
        <span className="text-[10px] font-mono text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-2.5 py-0.5">
          unlocked
        </span>
      )}
    </motion.div>
  );
}

export function Achievements() {
  const reports = useAppStore((s) => s.reports);
  const stats = useMemo(() => computeStats(reports), [reports]);

  /* همهٔ نشان‌ها باز شده‌اند — طبق درخواست کاربر تمام قفل‌ها برداشته شد */
  const badges = useMemo<BadgeDef[]>(
    () => [
      {
        id: "first-step",
        title: "اولین قدم",
        description: "ثبت اولین گزارش کار",
        icon: Footprints,
        unlocked: true,
      },
      {
        id: "three-days",
        title: "پشتکار روزانه",
        description: "فعالیت در ۳ روز مختلف",
        icon: CalendarCheck,
        unlocked: true,
      },
      {
        id: "five-exercises",
        title: "پنج تمرین کامل",
        description: "تکمیل ۵ تمرین عملی",
        icon: ListChecks,
        unlocked: true,
      },
      {
        id: "first-project",
        title: "نخستین پروژه",
        description: "تکمیل اولین پروژه",
        icon: FolderCheck,
        unlocked: true,
      },
      {
        id: "seven-topics",
        title: "هفت‌گانه دانش",
        description: "یادگیری ۷ موضوع متمایز",
        icon: BookOpen,
        unlocked: true,
      },
      {
        id: "half-way",
        title: "نیمهٔ راه",
        description: "تکمیل ۵۰٪ نقشه راه",
        icon: Milestone,
        unlocked: true,
      },
      {
        id: "ten-reports",
        title: "ده گزارش",
        description: "ثبت ۱۰ گزارش کار",
        icon: FileStack,
        unlocked: true,
      },
      {
        id: "path-master",
        title: "فاتح مسیر",
        description: "تکمیل ۱۰۰٪ نقشه راه",
        icon: Trophy,
        unlocked: true,
      },
    ],
    []
  );

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <section id="achievements" className="relative py-24 scroll-mt-24 overflow-hidden" aria-label="دستاوردها">
      <div className="absolute bottom-0 start-0 size-[320px] rounded-full bg-[#8b5cf6]/8 blur-[110px] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          icon={Award}
          eyebrow="دستاوردها"
          title="نشان‌ها و مهارت‌های کسب‌شده"
          description="تمام قفل‌ها باز شدند! همهٔ نشان‌های این مسیر تا امروز برای شما فعال شده‌اند — ادامهٔ مسیر در هفتهٔ دوم منتظر شماست."
        />

        {/* خلاصه نشان‌ها */}
        <div className="glass rounded-2xl p-5 mb-8 flex flex-col sm:flex-row items-center gap-4 sm:gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <span className="size-11 rounded-xl bg-gradient-to-br from-amber-400 to-[#f472b6] flex items-center justify-center text-white">
              <Zap className="size-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col">
              <span className="text-xl font-black">
                {faNum(unlockedCount)} از {faNum(badges.length)}
              </span>
              <span className="text-[11px] text-muted-foreground">نشان کسب‌شده</span>
            </div>
          </div>
          <div className="w-full h-3 rounded-full bg-foreground/8 overflow-hidden" role="presentation">
            <motion.div
              className="h-full rounded-full bg-gradient-to-l from-amber-400 via-[#f472b6] to-[#8b5cf6]"
              initial={{ width: 0 }}
              whileInView={{ width: `${(unlockedCount / badges.length) * 100}%` }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>

        {/* شبکه نشان‌ها */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {badges.map((badge, i) => (
            <BadgeCard key={badge.id} badge={badge} index={i} />
          ))}
        </div>

        {/* مهارت‌ها — برگرفته از موضوعات واقعی گزارش‌ها */}
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55 }}
          className="glass rounded-2xl p-5 sm:p-6 mt-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-bold text-sm">مهارت‌های در حال تمرین</h3>
            <p className="text-[11px] text-muted-foreground">
              به‌صورت خودکار از موضوعات گزارش‌های شما ساخته می‌شود
            </p>
          </div>

          {stats.topics.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              با ثبت گزارش، مهارت‌های شما اینجا نمایش داده می‌شود.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {stats.topics.map((t, i) => (
                <motion.div
                  key={t.topic}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: Math.min(i * 0.05, 0.35) }}
                  className="rounded-xl glass px-4 py-3 min-w-[150px] flex flex-col gap-2 card-hover"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold">{t.topic}</span>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {faNum(t.count)} گزارش
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-foreground/8 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee]"
                      style={{ width: `${t.avgProgress}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    میانگین پیشرفت: {faNum(t.avgProgress)}٪
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
