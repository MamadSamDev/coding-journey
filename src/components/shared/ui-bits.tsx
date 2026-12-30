"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import type { ActivityStatus, ActivityType } from "@/lib/types";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS_STYLES: Record<
  ActivityStatus,
  { dot: string; chip: string; bar: string; node: string }
> = {
  completed: {
    dot: "bg-emerald-400",
    chip: "text-emerald-300 bg-emerald-500/12 border-emerald-500/25 dark:text-emerald-300",
    bar: "from-emerald-400 to-teal-400",
    node: "border-emerald-400/70 bg-emerald-500/15 text-emerald-300",
  },
  "in-progress": {
    dot: "bg-amber-400",
    chip: "text-amber-300 bg-amber-500/12 border-amber-500/25 dark:text-amber-300",
    bar: "from-amber-400 to-orange-400",
    node: "border-amber-400/70 bg-amber-500/15 text-amber-300",
  },
  planned: {
    dot: "bg-sky-400",
    chip: "text-sky-300 bg-sky-500/12 border-sky-500/25 dark:text-sky-300",
    bar: "from-sky-400 to-cyan-400",
    node: "border-sky-400/60 bg-sky-500/12 text-sky-300",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: ActivityStatus;
  className?: string;
}) {
  const s = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        s.chip,
        className
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          s.dot,
          status === "in-progress" && "animate-pulse"
        )}
        aria-hidden="true"
      />
      {STATUS_LABEL[status]}
    </span>
  );
}

const TYPE_ICONS: Record<ActivityType, string> = {
  study: "مطالعه",
  exercise: "تمرین",
  project: "پروژه",
  rest: "استراحت",
};

const TYPE_CHIP_STYLES: Record<ActivityType, string> = {
  study: "border-brand-500/25 bg-brand-500/10 text-violet-300 dark:text-violet-300",
  exercise: "border-brand-500/25 bg-brand-500/10 text-violet-300 dark:text-violet-300",
  project: "border-brand-500/25 bg-brand-500/10 text-violet-300 dark:text-violet-300",
  rest: "border-white/15 bg-white/5 text-muted-foreground",
};

export function TypeChip({ type }: { type: ActivityType }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        TYPE_CHIP_STYLES[type]
      )}
    >
      {TYPE_ICONS[type] ?? TYPE_LABEL[type]}
    </span>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.45 }}
      className="glass rounded-3xl px-6 py-14 flex flex-col items-center text-center gap-4"
    >
      <div className="relative">
        <div className="absolute inset-0 blur-xl bg-brand/25 rounded-full" aria-hidden="true" />
        <div className="relative size-16 rounded-2xl glass-strong flex items-center justify-center">
          <Icon className="size-7 text-brand-soft" aria-hidden="true" />
        </div>
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="max-w-sm text-sm text-muted-foreground leading-6">{description}</p>
      {action ? <div className="mt-1">{action}</div> : null}
    </motion.div>
  );
}
