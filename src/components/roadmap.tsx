"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Binary,
  Box,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  CirclePlus,
  GitBranch,
  Hammer,
  Layers,
  Lightbulb,
  Map as MapIcon,
  Repeat,
  FunctionSquare,
  LoaderCircle,
  Pencil,
  Plus,
  Rocket,
  Sparkles,
  Trophy,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCanEdit } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SectionHeading } from "@/components/shared/section-heading";
import { useAppStore } from "@/lib/store";
import { roadmapProgress } from "@/lib/stats";
import { DAY_LABELS, STATUS_LABEL } from "@/lib/types";
import type { ActivityStatus, Report, RoadmapStage, StageContentPatch } from "@/lib/types";
import { faNum } from "@/lib/jalaali";
import { cn } from "@/lib/utils";

const STAGE_ICONS = [
  Lightbulb,
  Binary,
  Calculator,
  GitBranch,
  Repeat,
  FunctionSquare,
  Layers,
  Box,
  Hammer,
  Rocket,
] as const;

const STATUS_OPTIONS: ActivityStatus[] = ["completed", "in-progress", "planned"];

/** برش متن بلند تا حد مجاز، روی مرز کلمه — برای خلاصه‌سازی توضیح روزها */
function clipText(s: string, max = 220): string {
  const t = s.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[،؛,.:\s]+$/, "")}…`;
}

/** یکسان‌سازی متن برای مقایسهٔ فازی (حذف فاصله‌های اضافه و یکسان‌سازی حروف) */
function normText(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/[\u200c]/g, " ");
}

function StageIcon({ index }: { index: number }) {
  const Icon = STAGE_ICONS[index % STAGE_ICONS.length];
  return <Icon className="size-5" aria-hidden="true" />;
}

function StatusPicker({
  stage,
  onChange,
}: {
  stage: RoadmapStage;
  onChange: (status: ActivityStatus) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={`تغییر وضعیت ${stage.title.trim() || "ایستگاه خالی"}`}
      className="inline-flex rounded-xl border border-white/10 bg-foreground/4 p-1 gap-1"
    >
      {STATUS_OPTIONS.map((s) => {
        const selected = stage.status === s;
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              if (!selected) onChange(s);
            }}
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all",
              selected
                ? s === "completed" && "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "",
              selected
                ? s === "in-progress" && "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                : "",
              selected
                ? s === "planned" && "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                : "",
              !selected && "text-muted-foreground hover:text-foreground hover:bg-foreground/6"
            )}
          >
            {STATUS_LABEL[s]}
          </button>
        );
      })}
    </div>
  );
}

/** فرم ویرایش درون‌کارتی ایستگاه — برای تکمیل ایستگاه‌های خالی هفتهٔ دوم هم استفاده می‌شود */
function StageEditor({
  stage,
  onSave,
  onCancel,
}: {
  stage: RoadmapStage;
  onSave: (patch: StageContentPatch) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(stage.title);
  const [description, setDescription] = useState(stage.description);
  const [pointsText, setPointsText] = useState(stage.points.join("، "));

  const submit = () => {
    const t = title.trim();
    const d = description.trim();
    const points = pointsText
      .split(/[،,]/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (!t && !d) {
      toast.error("برای ذخیره، عنوان یا توضیح ایستگاه را بنویسید");
      return;
    }
    onSave({ title: t, description: d, points });
  };

  return (
    <div className="mt-3 rounded-xl border border-brand-500/30 bg-foreground/4 p-3 flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`stage-title-${stage.id}`} className="text-[11px] font-medium text-muted-foreground">
          عنوان ایستگاه
        </label>
        <Input
          id={`stage-title-${stage.id}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثلاً: اولین پروژه‌ام با کمک هوش مصنوعی"
          className="h-9 text-[13px]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`stage-desc-${stage.id}`} className="text-[11px] font-medium text-muted-foreground">
          توضیح کوتاه
        </label>
        <Textarea
          id={`stage-desc-${stage.id}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="در این ایستگاه چه یاد گرفتید یا چه کاری انجام دادید؟"
          rows={3}
          className="text-[13px] min-h-[72px]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`stage-points-${stage.id}`} className="text-[11px] font-medium text-muted-foreground">
          زیرموضوعات <span className="text-[10px] opacity-70">(با ویرگول جدا کنید)</span>
        </label>
        <Input
          id={`stage-points-${stage.id}`}
          value={pointsText}
          onChange={(e) => setPointsText(e.target.value)}
          placeholder="مثلاً: تمرین روزانه، نوشتن پرامپت، خروجی گرفتن"
          className="h-9 text-[13px]"
        />
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={submit} className="gap-1.5">
          <Check className="size-4" aria-hidden="true" />
          ذخیره
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel} className="gap-1.5">
          <X className="size-4" aria-hidden="true" />
          انصراف
        </Button>
      </div>
    </div>
  );
}

function Station({
  stage,
  index,
  total,
  onStatusChange,
  onEdit,
}: {
  stage: RoadmapStage;
  index: number;
  total: number;
  onStatusChange: (id: string, status: ActivityStatus) => void;
  onEdit: (id: string, patch: StageContentPatch) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const canEdit = useCanEdit();
  const done = stage.status === "completed";
  const doing = stage.status === "in-progress";
  const isEven = index % 2 === 0;
  /* ایستگاه خالی = بدون عنوان، بدون توضیح و بدون زیرموضوع */
  const isEmpty =
    !stage.title.trim() && !stage.description.trim() && stage.points.length === 0;
  const stageName = stage.title.trim() || `ایستگاه ${faNum(index + 1)}`;

  const nodeState = done
    ? "border-emerald-400/80 bg-emerald-500/15 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.35)]"
    : doing
      ? "border-amber-400/80 bg-amber-500/15 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.3)] animate-pulse-ring"
      : "border-white/25 bg-white/6 text-muted-foreground";

  return (
    <div className="relative sm:grid sm:grid-cols-2">
      {/* گره روی خط مرکزی */}
      <div
        className="absolute start-0 sm:start-1/2 sm:translate-x-1/2 top-6 z-10"
        aria-hidden="true"
      >
        <div
          className={cn(
            "size-11 rounded-full border-2 flex items-center justify-center bg-[#0a0c1c] transition-colors",
            nodeState
          )}
        >
          {isEmpty ? (
            <CirclePlus className="size-5" aria-hidden="true" />
          ) : (
            <StageIcon index={index} />
          )}
        </div>
      </div>

      {/* کارت ایستگاه — یک‌درمیان دو طرف خط */}
      <div
        className={cn(
          "w-full ps-12",
          isEven
            ? "sm:col-start-1 sm:ps-0 sm:pe-14"
            : "sm:col-start-2 sm:ps-14"
        )}
      >
        <div
          className={cn(
            "glass card-hover rounded-2xl p-4 sm:p-5",
            done && "border-emerald-500/25",
            isEmpty && "border-dashed"
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-mono text-muted-foreground">
                مرحله {faNum(index + 1)}/{faNum(total)}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                  done && "text-emerald-300 bg-emerald-500/10 border-emerald-500/25",
                  doing && "text-amber-300 bg-amber-500/10 border-amber-500/25",
                  !done && !doing && "text-sky-300 bg-sky-500/10 border-sky-500/25"
                )}
              >
                {done ? (
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                ) : doing ? (
                  <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Circle className="size-3" aria-hidden="true" />
                )}
                {STATUS_LABEL[stage.status]}
              </span>
            </div>
          </div>

          {editing ? (
            <StageEditor
              stage={stage}
              onSave={(patch) => {
                onEdit(stage.id, patch);
                setEditing(false);
                toast.success(
                  isEmpty
                    ? `ایستگاه ${faNum(index + 1)} تکمیل شد`
                    : `ایستگاه «${patch.title || stageName}» به‌روزرسانی شد`,
                  {
                    description:
                      patch.points.length > 0
                        ? `${faNum(patch.points.length)} زیرموضوع ثبت شد`
                        : undefined,
                  }
                );
              }}
              onCancel={() => setEditing(false)}
            />
          ) : isEmpty ? (
            <>
              <h3 className="mt-2 font-bold text-[15px] text-muted-foreground/80">
                ایستگاه خالی هفتهٔ دوم
              </h3>
              <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground/70">
                این ایستگاه عمداً خالی مانده است؛ با دکمهٔ «تکمیل ایستگاه» خودتان بنویسید در
                هفتهٔ دوم چه یاد گرفتید و چه کارهایی انجام دادید.
              </p>
            </>
          ) : (
            <>
              <h3 className="mt-2 font-bold text-[15px]">{stage.title}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-muted-foreground">{stage.description}</p>
            </>
          )}

          {/* زیرموضوعات */}
          {!editing && stage.points.length > 0 && (
            <div className={cn("grid transition-all duration-300", open ? "grid-rows-[1fr] opacity-100 mt-3" : "grid-rows-[0fr] opacity-0")}>
              <div className="overflow-hidden">
                <ul className="flex flex-wrap gap-1.5 pb-1">
                  {stage.points.map((p) => (
                    <li
                      key={p}
                      className="rounded-lg bg-foreground/6 border border-white/8 px-2.5 py-1 text-[11px] text-foreground/80"
                    >
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {!editing && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {canEdit && (
                <StatusPicker
                  stage={stage}
                  onChange={(s) => {
                    onStatusChange(stage.id, s);
                    toast.success(`وضعیت «${stageName}» به‌روزرسانی شد`, {
                      description: STATUS_LABEL[s],
                    });
                  }}
                />
              )}
              {stage.points.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen((v) => !v)}
                  aria-expanded={open}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-soft hover:text-foreground transition-colors"
                >
                  <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
                  {open ? "بستن جزئیات" : "جزئیات مرحله"}
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setEditing(true);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all",
                    isEmpty
                      ? "border-brand-500/40 bg-brand-500/15 text-brand-soft hover:bg-brand-500/25"
                      : "border-white/10 bg-foreground/4 text-muted-foreground hover:text-foreground hover:bg-foreground/8"
                  )}
                >
                  {isEmpty ? (
                    <Plus className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Pencil className="size-3" aria-hidden="true" />
                  )}
                  {isEmpty ? "تکمیل ایستگاه" : "ویرایش"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RoadmapSection() {
  const stages = useAppStore((s) => s.stages);
  const reports = useAppStore((s) => s.reports);
  const setStageStatus = useAppStore((s) => s.setStageStatus);
  const updateStage = useAppStore((s) => s.updateStage);

  const percent = useMemo(() => roadmapProgress(stages), [stages]);
  const doneCount = useMemo(() => stages.filter((s) => s.status === "completed").length, [stages]);

  /* گزارش‌های غیر استراحتِ هفتهٔ دوم، مرتب بر اساس روز */
  const week2Reports = useMemo(
    () =>
      reports
        .filter((r) => (r.week ?? 1) === 2 && r.type !== "rest")
        .sort((a, b) => (a.day ?? 99) - (b.day ?? 99) || a.createdAt - b.createdAt),
    [reports]
  );

  /* ایستگاه‌های بدون محتوا */
  const emptyStages = useMemo(
    () =>
      stages.filter(
        (s) => !s.title.trim() && !s.description.trim() && s.points.length === 0
      ),
    [stages]
  );

  /**
   * گزارش‌های هفتهٔ دوم که هنوز در هیچ ایستگاهی منعکس نشده‌اند؛
   * اگر کاربر خودش ایستگاهی را دستی نوشته باشد، همان محتوا دوباره کپی نمی‌شود.
   */
  const freshWeek2Reports = useMemo(() => {
    const haystack = normText(
      stages
        .filter((s) => s.title.trim() || s.description.trim() || s.points.length > 0)
        .map((s) => `${s.title} ${s.description} ${s.points.join(" ")}`)
        .join(" | ")
    );
    if (!haystack) return week2Reports;
    return week2Reports.filter((r) => {
      const t = normText(r.title);
      const d = normText(r.description);
      const titleSeen = t.length >= 4 && haystack.includes(t);
      const descSeen = d.length >= 25 && haystack.includes(d.slice(0, 25));
      return !titleSeen && !descSeen;
    });
  }, [stages, week2Reports]);

  const skippedCount = week2Reports.length - freshWeek2Reports.length;
  const canAutoFill = freshWeek2Reports.length > 0 && emptyStages.length > 0;

  /** خلاصهٔ گزارش‌های هفتهٔ دوم را گروه‌بندی و در ایستگاه‌های خالی می‌نویسد */
  const autoFillFromWeek2 = () => {
    if (freshWeek2Reports.length === 0 || emptyStages.length === 0) return;
    const source = freshWeek2Reports;
    const groupCount = Math.min(source.length, emptyStages.length);
    const base = Math.floor(source.length / groupCount);
    const rem = source.length % groupCount;
    let cursor = 0;
    for (let g = 0; g < groupCount; g++) {
      const size = base + (g < rem ? 1 : 0);
      const group = source.slice(cursor, cursor + size);
      cursor += size;
      const stage = emptyStages[g];
      const first = group[0];
      const last = group[group.length - 1];
      const dayOrdinal = (r: Report) =>
        (DAY_LABELS[(r.day ?? 1) - 1] ?? "روز اول").replace(/^روز /, "");
      const firstDay = dayOrdinal(first);
      const lastDay = dayOrdinal(last);
      const titles = Array.from(
        new Set(group.map((r) => r.title.trim()).filter(Boolean))
      );
      let title: string;
      if (group.length === 1 || first.day === last.day) {
        title = titles[0] || firstDay;
      } else {
        const joined = titles.slice(0, 3).join(" و ");
        title =
          joined && joined.length <= 60
            ? joined
            : `روزهای ${firstDay} تا ${lastDay}`;
      }
      const description =
        group.length === 1
          ? first.description.trim()
          : group
              .map(
                (r) =>
                  `${DAY_LABELS[(r.day ?? 1) - 1] ?? "روز"}: ${clipText(r.description)}`
              )
              .join("؛ ");
      const points = Array.from(
        new Set(group.map((r) => r.topic.trim()).filter(Boolean))
      ).slice(0, 3);
      const allCompleted = group.every((r) => r.status === "completed");
      const anyStarted = group.some(
        (r) => r.status === "completed" || r.status === "in-progress"
      );
      const status: ActivityStatus = allCompleted
        ? "completed"
        : anyStarted
          ? "in-progress"
          : "planned";
      updateStage(stage.id, { title, description, points, status });
    }
    toast.success(`${faNum(groupCount)} ایستگاه خالی از گزارش‌های هفتهٔ دوم تکمیل شد`, {
      description:
        skippedCount > 0
          ? `${faNum(skippedCount)} گزارشی که قبلاً در ایستگاه‌ها بود تکرار نشد؛ محتوای هر ایستگاه با «ویرایش» قابل تغییر است.`
          : "می‌توانید محتوای هر ایستگاه را با دکمهٔ «ویرایش» دستی هم تغییر دهید.",
    });
  };

  return (
    <section id="roadmap" className="relative py-24 scroll-mt-24 overflow-hidden" aria-label="نقشه راه یادگیری">
      <div className="absolute top-1/4 end-0 size-[300px] rounded-full bg-[#22d3ee]/8 blur-[100px] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
        <SectionHeading
          icon={MapIcon}
          eyebrow="نقشه راه"
          title="ایستگاه‌های مسیر یادگیری"
          description="پنج ایستگاه اول، خلاصهٔ هفتهٔ اول یادگیری شماست؛ پنج ایستگاه میانی روایت هفتهٔ دوم و پنج ایستگاه آخر، خلاصهٔ گزارش فصل پنجم است. محتوای هر ایستگاه را می‌توانید هر زمان با دکمهٔ ویرایش به‌روز کنید — تغییرات روی سرور ذخیره می‌شود."
        />

        {/* نوار پیشرفت مسیر */}
        <div
          className={cn(
            "glass rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-8",
            canAutoFill ? "mb-6" : "mb-12"
          )}
        >
          <div className="flex items-center gap-3 shrink-0">
            <span className="size-11 rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white">
              <Trophy className="size-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col">
              <span className="text-xl font-black">{faNum(percent)}٪</span>
              <span className="text-[11px] text-muted-foreground">
                {faNum(doneCount)} از {faNum(stages.length)} مرحله تکمیل شده
              </span>
            </div>
          </div>
          <div className="w-full h-3 rounded-full bg-foreground/8 overflow-hidden" role="presentation">
            <motion.div
              className="h-full rounded-full bg-gradient-to-l from-[#34d399] to-[#22d3ee]"
              initial={{ width: 0 }}
              whileInView={{ width: `${percent}%` }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>

        {/* خلاصه‌سازی خودکار گزارش‌های هفتهٔ دوم در ایستگاه‌های خالی */}
        {canAutoFill && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="glass rounded-2xl p-4 sm:p-5 mb-12 flex flex-col sm:flex-row items-center justify-between gap-4"
            role="group"
            aria-label="پر کردن خودکار ایستگاه‌های خالی با خلاصهٔ گزارش‌های هفتهٔ دوم"
          >
            <div className="flex items-center gap-3">
              <span className="size-11 rounded-xl bg-gradient-to-br from-[#22d3ee] to-[#8b5cf6] flex items-center justify-center text-white shrink-0">
                <Wand2 className="size-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-bold">خلاصهٔ هفتهٔ دوم، در ایستگاه‌های خالی</span>
                <span className="text-[11px] text-muted-foreground">
                  خلاصهٔ {faNum(freshWeek2Reports.length)} گزارش ثبت‌شدهٔ هفتهٔ دوم به‌صورت خودکار در {faNum(emptyStages.length)} ایستگاه خالی نوشته می‌شود
                  {skippedCount > 0
                    ? `؛ ${faNum(skippedCount)} گزارشی که قبلاً در ایستگاه‌ها آمده تکرار نمی‌شود`
                    : ""}
                </span>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={autoFillFromWeek2}
              className="gap-1.5 shrink-0"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              خلاصه‌سازی و پر کردن
            </Button>
          </motion.div>
        )}

        {/* مسیر عمودی */}
        <div className="relative" role="list" aria-label="ایستگاه‌های نقشه راه">
          {/* خط مرکزی */}
          <div
            className="absolute inset-y-0 start-[22px] sm:start-1/2 sm:-translate-x-1/2 rtl:sm:translate-x-1/2 w-px bg-gradient-to-b from-[#8b5cf6]/70 via-[#8b5cf6]/30 to-[#22d3ee]/60"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-8 sm:gap-10">
            {stages.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-10">
                فعلاً مرحله‌ای در نقشه راه وجود ندارد.
              </p>
            ) : (
              stages.map((stage, i) => (
                <motion.div
                  key={stage.id}
                  role="listitem"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Station
                    stage={stage}
                    index={i}
                    total={stages.length}
                    onStatusChange={setStageStatus}
                    onEdit={updateStage}
                  />
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
