"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Calendar,
  CalendarRange,
  ChevronDown,
  CirclePlus,
  ClipboardList,
  Eye,
  FileCode2,
  FilterX,
  LockKeyhole,
  LogIn,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/section-heading";
import { EmptyState, StatusBadge, TypeChip } from "@/components/shared/ui-bits";
import { ReportFormDialog } from "./report-form-dialog";
import { ReportDetailDialog } from "./report-detail-dialog";
import { useAppStore } from "@/lib/store";
import { canEditSync, useAuthGate, useAuthStore, useCanEdit } from "@/lib/auth-client";
import { openAuthDialog } from "@/lib/auth-dialog";
import { computeStats } from "@/lib/stats";
import {
  TOTAL_DAYS_PER_WEEK,
  STATUS_LABEL,
  dayLabel,
  weekLabel,
} from "@/lib/types";
import type { ActivityStatus, Report, SlotPreset } from "@/lib/types";
import {
  faNum,
  formatJalaliLong,
  jalaliMonthKey,
  jalaliMonthLabel,
  shiftISO,
  todayISO,
} from "@/lib/jalaali";
import { cn } from "@/lib/utils";

type TimelineItem =
  | { kind: "week-header"; week: number; filled: number }
  | { kind: "report"; report: Report; node: number }
  | { kind: "slot"; week: number; day: number; date: string };

/** تاریخ پیشنهادی یک روز از یک هفته بر اساس تاریخ شروع هفتهٔ اول */
function slotDateOf(anchor: string | undefined, week: number, day: number): string {
  const base = anchor && /^\d{4}-\d{2}-\d{2}$/.test(anchor) ? anchor : shiftISO(todayISO(), -7);
  return shiftISO(base, (week - 1) * TOTAL_DAYS_PER_WEEK + (day - 1));
}

/** اولین روزِ خالی بین همهٔ هفته‌ها — برای پیش‌فرض دکمهٔ «افزودن گزارش» */
function computeFirstEmptySlot(reports: Report[], weekNumbers: number[]): SlotPreset {
  const covered = new Set(reports.map((r) => `${r.week ?? 1}-${r.day}`));
  for (const w of weekNumbers) {
    for (let d = 1; d <= TOTAL_DAYS_PER_WEEK; d++) {
      if (!covered.has(`${w}-${d}`)) return { week: w, day: d };
    }
  }
  /* همهٔ روزهای هفته‌های موجود پر شده‌اند → روز اول هفتهٔ بعدی پیش‌فرض می‌شود */
  const maxWeek = weekNumbers.length > 0 ? Math.max(...weekNumbers) : 2;
  return { week: maxWeek + 1, day: 1 };
}

export function ReportsSection() {
  const reports = useAppStore((s) => s.reports);
  const weekAnchor = useAppStore((s) => s.weekAnchor);
  const deleteReport = useAppStore((s) => s.deleteReport);
  const canEdit = useCanEdit();
  const guest = useAuthGate();
  const authUser = useAuthStore((s) => s.user);
  const authEnforced = useAuthStore((s) => s.authEnforced);
  const authLoading = useAuthStore((s) => s.status === "loading");
  const stats = useMemo(() => computeStats(reports), [reports]);

  /*
   * قفل مشاهدهٔ گزارش‌ها — «همهٔ» هفته‌ها (از اول تا آخرین هفتهٔ ثبت‌شده)
   * برای کاربرِ واردنشده قفل هستند؛ حتی هفته‌ای که به‌صورت خودکار به‌عنوان
   * پیش‌فرض انتخاب می‌شود. تا وقتی هم وضعیت سرور معلوم نیست
   * (authEnforced = null) قفل پیش‌فرض است تا محتوا حتی برای یک لحظه
   * به مهمان‌ها نشت نکند.
   */
  const reportsLocked = !authUser && authEnforced !== false;
  const authPending = authLoading && !authUser;

  /* فیلترها */
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ActivityStatus>("all");
  const [topicFilter, setTopicFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");

  /* دیالوگ‌ها */
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Report | null>(null);
  const [slotPreset, setSlotPreset] = useState<SlotPreset | null>(null);
  const [detail, setDetail] = useState<Report | null>(null);
  const [deleting, setDeleting] = useState<Report | null>(null);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  /* هفتهٔ فعال تایم‌لاین؛ null یعنی هفتهٔ آخرین فعالیت به‌صورت خودکار انتخاب شود */
  const [activeWeek, setActiveWeek] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = reports.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (topicFilter !== "all" && r.topic !== topicFilter) return false;
      if (monthFilter !== "all" && jalaliMonthKey(r.date) !== monthFilter) return false;
      if (q) {
        const haystack = `${r.title} ${r.topic} ${r.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    /* ترتیب روزنامهای: اول بر اساس شمارهٔ روز هفته، بعد تاریخ */
    return list.sort((a, b) => {
      const da = a.day ?? TOTAL_DAYS_PER_WEEK + 1;
      const db = b.day ?? TOTAL_DAYS_PER_WEEK + 1;
      if (da !== db) return da - db;
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.createdAt - b.createdAt;
    });
  }, [reports, query, statusFilter, topicFilter, monthFilter]);

  const hasActiveFilters =
    query.trim() !== "" || statusFilter !== "all" || topicFilter !== "all" || monthFilter !== "all";

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
    setTopicFilter("all");
    setMonthFilter("all");
    toast.info("فیلترها پاک شدند");
  };

  /* هفته‌های موجود: هفته‌های اول تا پنجم همیشه نمایش داده می‌شوند؛ هفته‌های بعدی هم با اولین گزارش ظاهر می‌شوند */
  const weekNumbers = useMemo(() => {
    const set = new Set<number>([1, 2, 3, 4, 5]);
    for (const r of reports) set.add(r.week ?? 1);
    return Array.from(set).sort((a, b) => a - b);
  }, [reports]);

  /* هفتهٔ پیش‌فرض تایم‌لاین: همیشه هفتهٔ اول */
  const selectedWeek = activeWeek ?? 1;

  /** اولین روزِ خالی بین همهٔ هفته‌ها — برای پیش‌فرض دکمهٔ «افزودن گزارش» */
  const firstEmptySlot = computeFirstEmptySlot(reports, weekNumbers);

  /* ساخت آیتم‌های تایم‌لاین فقط برای هفتهٔ انتخاب‌شده: سربرگ + کارت گزارش‌ها + روزهای خالی */
  const timelineItems = useMemo<TimelineItem[]>(() => {
    if (reports.length === 0) return [];
    const items: TimelineItem[] = [];
    const showSlots = !hasActiveFilters;

    const weekReportsAll = reports.filter((r) => (r.week ?? 1) === selectedWeek);
    const weekReports = filtered.filter((r) => (r.week ?? 1) === selectedWeek);
    if (hasActiveFilters && weekReports.length === 0) return items;

    items.push({ kind: "week-header", week: selectedWeek, filled: weekReportsAll.length });

    let seq = 0;
    for (const r of weekReports) {
      seq += 1;
      items.push({ kind: "report", report: r, node: r.day ?? seq });
    }

    if (showSlots) {
      const covered = new Set(
        weekReportsAll.map((r) => r.day).filter((d): d is number => typeof d === "number")
      );
      for (let d = 1; d <= TOTAL_DAYS_PER_WEEK; d++) {
        if (!covered.has(d)) {
          items.push({ kind: "slot", week: selectedWeek, day: d, date: slotDateOf(weekAnchor, selectedWeek, d) });
        }
      }
    }
    return items;
  }, [reports, filtered, hasActiveFilters, weekAnchor, selectedWeek]);

  /*
   * دفعهٔ مهمان‌ها: تعامل با گزارش‌ها (هفته‌ها، روزها، جزئیات) فرم ثبت‌نام
   * را همان‌جا باز می‌کند؛ بعد از ورود موفق، همان کاری که کاربر می‌خواست
   * خودکار ادامه پیدا می‌کند.
   */
  const openForm = (editingReport: Report | null, preset: SlotPreset | null) => {
    setEditing(editingReport);
    setSlotPreset(preset);
    setFormOpen(true);
  };

  /** برای عملیات مالک‌محور: مهمان ← فرم ثبت‌نام؛ کاربرِ غیرمالک ← پیام نقش */
  const requireOwner = (what: string, run: () => void) => {
    if (guest) {
      openAuthDialog({
        mode: "signup",
        reason: `برای ${what} ابتدا حساب بسازید یا وارد شوید.`,
        after: () => {
          if (canEditSync()) run();
          else toast.error("ویرایش سایت فقط توسط مالک امکان‌پذیر است.");
        },
      });
      return;
    }
    if (!canEdit) {
      toast.error("ویرایش سایت فقط توسط مالک امکان‌پذیر است.");
      return;
    }
    run();
  };

  /** مشاهدهٔ محتوا: مهمان ← فرم ثبت‌نام؛ بعد از ورود همان کار ادامه می‌یابد */
  const requireViewer = (what: string, run: () => void) => {
    if (guest) {
      openAuthDialog({
        mode: "signup",
        reason: `برای ${what} حساب بسازید یا وارد شوید.`,
        after: run,
      });
      return;
    }
    run();
  };

  const openNew = () => requireOwner("ثبت گزارش جدید", () => openForm(null, firstEmptySlot));

  const openSlot = (week: number, day: number) =>
    requireOwner(`ثبت فعالیت «${dayLabel(week, day)}»`, () => openForm(null, { week, day }));

  const openEdit = (report: Report) =>
    requireOwner("ویرایش گزارش", () => openForm(report, null));

  const openDetail = (report: Report) =>
    requireViewer("خواندن جزئیات کامل گزارش", () => setDetail(report));

  const openWeek = (week: number) =>
    requireViewer(`مشاهدهٔ گزارش‌های ${weekLabel(week)}`, () => setActiveWeek(week));

  const confirmDelete = () => {
    if (!deleting) return;
    deleteReport(deleting.id);
    toast.success("گزارش حذف شد", { description: deleting.title });
    setDeleting(null);
  };

  return (
    <section id="reports" className="relative py-24 scroll-mt-24 overflow-hidden" aria-label="گزارش فعالیت‌ها">
      {/* هاله پس‌زمینه */}
      <div className="absolute top-1/3 start-0 size-[320px] rounded-full bg-[#8b5cf6]/8 blur-[100px] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          icon={ClipboardList}
          eyebrow="گزارش کار"
          title="روایت فعالیت‌های روزانه"
          description="گزارش هفته‌به‌هفتهٔ یادگیری؛ با دکمه‌های هفته، فعالیت‌های همان هفته را با انیمیشن ببینید و روزهای خالی را ثبت و ویرایش کنید — همه‌چیز به‌صورت خودکار روی سرور ذخیره می‌شود و در نسخهٔ منتشرشدهٔ سایت هم همان‌طور نمایش داده می‌شود."
        />

        {/* نوار ابزار */}
        <div className="glass rounded-2xl p-3 sm:p-4 flex flex-col gap-3 mb-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجو در عنوان، موضوع و توضیحات…"
                aria-label="جست‌وجوی گزارش‌ها"
                className="ps-9 h-10 rounded-xl"
              />
            </div>
            {canEdit ? (
              <Button
                type="button"
                onClick={openNew}
                className="h-10 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0 shrink-0"
              >
                <Plus className="size-4" aria-hidden="true" />
                افزودن گزارش
              </Button>
            ) : guest ? (
              <Button
                type="button"
                onClick={openNew}
                variant="outline"
                className="h-10 rounded-xl glass border-brand-500/40 text-brand-soft shrink-0"
              >
                <LogIn className="size-4" aria-hidden="true" />
                ورود برای ویرایش
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger aria-label="فیلتر وضعیت" className="w-[150px] h-9 rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                {(Object.keys(STATUS_LABEL) as ActivityStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={topicFilter} onValueChange={setTopicFilter}>
              <SelectTrigger aria-label="فیلتر موضوع" className="w-[160px] h-9 rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-56">
                <SelectItem value="all">همه موضوعات</SelectItem>
                {stats.topics.map((t) => (
                  <SelectItem key={t.topic} value={t.topic}>
                    {t.topic}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={monthFilter} onValueChange={setMonthFilter}>
              <SelectTrigger aria-label="فیلتر تاریخ" className="w-[160px] h-9 rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه تاریخ‌ها</SelectItem>
                {stats.monthKeys.map((k) => (
                  <SelectItem key={k} value={k}>
                    {jalaliMonthLabel(k)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                onClick={clearFilters}
                className="h-9 rounded-xl text-xs text-muted-foreground hover:text-foreground"
              >
                <FilterX className="size-3.5" aria-hidden="true" />
                پاک‌کردن فیلترها
              </Button>
            )}

            <span className="ms-auto text-[11px] text-muted-foreground whitespace-nowrap">
              {faNum(filtered.length)} گزارش از {faNum(reports.length)}
            </span>
          </div>
        </div>

        {/* دکمه‌های انتخاب هفته */}
        {reports.length > 0 && (
          <div
            className="glass rounded-2xl p-2 flex flex-wrap items-center gap-1.5 mb-8"
            role="tablist"
            aria-label="انتخاب هفتهٔ گزارش‌ها"
          >
            {weekNumbers.map((w) => {
              const filled = reports.filter((r) => (r.week ?? 1) === w).length;
              const isActive = w === selectedWeek;
              return (
                <button
                  key={w}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => openWeek(w)}
                  className={cn(
                    "relative rounded-xl px-4 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60",
                    isActive ? "text-white" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="week-pill"
                      className="absolute inset-0 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] shadow-[0_0_20px_rgba(139,92,246,0.45)]"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-2">
                    {weekLabel(w)}
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                        isActive ? "bg-white/20 text-white" : "bg-foreground/8 text-muted-foreground"
                      )}
                    >
                      {faNum(filled)}/{faNum(TOTAL_DAYS_PER_WEEK)}
                    </span>
                  </span>
                </button>
              );
            })}
            <span className="ms-auto text-[11px] text-muted-foreground ps-3 hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap">
              {guest ? (
                <>
                  <LockKeyhole className="size-3.5 text-brand-soft" aria-hidden="true" />
                  برای دیدن همهٔ هفته‌ها، حساب بسازید
                </>
              ) : (
                "هفتهٔ موردنظر را انتخاب کنید"
              )}
            </span>
          </div>
        )}

        {/* تایم‌لاین هفته‌محور — برای مهمان‌ها همهٔ هفته‌ها پشت قفل ثبت‌نام است */}
        {reports.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="هنوز گزارشی ثبت نشده است"
            description="اولین قدم را بردارید! با ثبت اولین گزارش، داشبورد و نقشه راه زنده می‌شوند."
            action={
              canEdit || guest ? (
                <Button
                  type="button"
                  onClick={openNew}
                  className="rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  ثبت اولین گزارش
                </Button>
              ) : undefined
            }
          />
        ) : authPending ? (
          /* نشست هنوز در حال بازیابی است؛ نه قفل نشان می‌دهیم نه محتوا تا پرش نداشته باشیم */
          <div className="glass rounded-2xl py-14 flex flex-col items-center gap-3" role="status">
            <span className="size-6 rounded-full border-2 border-white/10 border-t-[#22d3ee] animate-spin" aria-hidden="true" />
            <p className="text-[12px] text-muted-foreground">در حال بازکردن گزارش‌ها…</p>
          </div>
        ) : reportsLocked ? (
          <LockedReportsGate
            onOpenAuth={(mode) =>
              openAuthDialog({
                mode,
                reason: "برای مشاهدهٔ گزارش‌ها حساب بسازید یا وارد شوید.",
                after: () => setActiveWeek(selectedWeek),
              })
            }
          />
        ) : filtered.length === 0 || timelineItems.length === 0 ? (
          <EmptyState
            icon={FilterX}
            title="گزارشی مطابق فیلترها یافت نشد"
            description="ترکیب فیلترها را تغییر دهید، همه فیلترها را پاک کنید یا هفتهٔ دیگری را از دکمه‌های بالا انتخاب کنید."
            action={
              <Button type="button" onClick={clearFilters} variant="outline" className="rounded-xl glass">
                پاک‌کردن فیلترها
              </Button>
            }
          />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedWeek}
              initial={{ opacity: 0, y: 26, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
              role="list"
              aria-label={`گزارش‌های ${weekLabel(selectedWeek)}`}
            >
              {/* خط عمودی */}
              <div
                className="absolute top-2 bottom-2 start-[13px] sm:start-[15px] w-px bg-gradient-to-b from-[#8b5cf6]/60 via-[#8b5cf6]/25 to-[#22d3ee]/40"
                aria-hidden="true"
              />

              <div className="flex flex-col gap-5">
              {timelineItems.map((item, i) => {
                if (item.kind === "week-header") {
                  return (
                    <WeekHeader key={`week-${item.week}`} week={item.week} filled={item.filled} canEdit={canEdit} />
                  );
                }
                if (item.kind === "slot") {
                  return (
                    <EmptySlot
                      key={`slot-${item.week}-${item.day}`}
                      week={item.week}
                      day={item.day}
                      date={item.date}
                      mode={canEdit ? "owner" : guest ? "guest" : "viewer"}
                      onAdd={() => openSlot(item.week, item.day)}
                    />
                  );
                }
                  const report = item.report;
                  const codeOpen = expandedCode === report.id;
                  return (
                    <motion.article
                      key={report.id}
                      layout
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: "-40px" }}
                      transition={{ duration: 0.5, delay: Math.min(i * 0.04, 0.25), ease: [0.22, 1, 0.36, 1] }}
                      role="listitem"
                      className="relative ps-10 sm:ps-12"
                    >
                      {/* نقطه تایم‌لاین — شمارهٔ روز */}
                      <span
                        className={cn(
                          "absolute start-0 top-6 size-7 rounded-full border-2 flex items-center justify-center text-[10px] font-bold bg-background",
                          report.status === "completed" && "border-emerald-400/70 text-emerald-300",
                          report.status === "in-progress" && "border-amber-400/70 text-amber-300",
                          report.status === "planned" && "border-sky-400/60 text-sky-300"
                        )}
                        aria-hidden="true"
                      >
                        {faNum(item.node)}
                      </span>

                      <div className="glass card-hover rounded-2xl p-5">
                        {/* سربرگ */}
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                          <h3 className="font-bold text-[15px] leading-6">{report.title}</h3>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={report.status} />
                            <TypeChip type={report.type} />
                          </div>
                        </div>

                        {/* متادیتا */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground mb-3">
                          {typeof report.day === "number" ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-brand-soft">
                              <CalendarRange className="size-3.5" aria-hidden="true" />
                              {dayLabel(report.week ?? 1, report.day)}
                            </span>
                          ) : null}
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="size-3.5" aria-hidden="true" />
                            {formatJalaliLong(report.date)}
                          </span>
                          <span>موضوع: {report.topic}</span>
                          {report.code ? (
                            <span className="inline-flex items-center gap-1">
                              <FileCode2 className="size-3.5" aria-hidden="true" />
                              دارای کد نمونه
                            </span>
                          ) : null}
                        </div>

                        {/* توضیحات */}
                        <p className="text-[13px] leading-6 text-foreground/85 line-clamp-3">
                          {report.description}
                        </p>

                        {/* پیشرفت */}
                        <div className="mt-4">
                          <div className="flex items-center justify-between text-[11px] mb-1.5">
                            <span className="text-muted-foreground">پیشرفت</span>
                            <span className="font-bold">{faNum(report.progress)}٪</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-foreground/8 overflow-hidden" role="presentation">
                            <motion.div
                              initial={{ width: 0 }}
                              whileInView={{ width: `${report.progress}%` }}
                              viewport={{ once: true }}
                              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                              className={cn(
                                "h-full rounded-full bg-gradient-to-l",
                                report.status === "completed" && STATUS_STYLES_BAR.completed,
                                report.status === "in-progress" && STATUS_STYLES_BAR["in-progress"],
                                report.status === "planned" && STATUS_STYLES_BAR.planned
                              )}
                            />
                          </div>
                        </div>

                        {/* پیش‌نمایش کد */}
                        {report.code ? (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={() => setExpandedCode(codeOpen ? null : report.id)}
                              aria-expanded={codeOpen}
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-soft hover:text-foreground transition-colors"
                            >
                              <ChevronDown
                                className={cn("size-3.5 transition-transform", codeOpen && "rotate-180")}
                                aria-hidden="true"
                              />
                              {codeOpen ? "بستن پیش‌نمایش کد" : "نمایش کد تمرین"}
                            </button>
                            {codeOpen && (
                              <motion.pre
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                transition={{ duration: 0.3 }}
                                className="overflow-hidden"
                              >
                                <code
                                  dir="ltr"
                                  className="mt-2 block rounded-xl border border-white/8 bg-[#0d1022]/80 p-3.5 font-mono text-[11.5px] leading-6 text-[#c9d2ff] text-start whitespace-pre overflow-x-auto"
                                >
                                  {report.code}
                                </code>
                              </motion.pre>
                            )}
                          </div>
                        ) : null}

                        {/* اکشن‌ها */}
                        <div className="mt-4 pt-3 border-t border-white/6 flex items-center gap-2 flex-wrap">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openDetail(report)}
                            className="h-8 rounded-lg text-xs glass border-brand-500/30 hover:border-brand-500/60 text-foreground"
                            variant="outline"
                            aria-label={`نمایش کامل گزارش ${report.title}`}
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            نمایش کامل
                          </Button>
                          {canEdit && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => openEdit(report)}
                                className="h-8 rounded-lg text-xs text-muted-foreground hover:text-foreground"
                                aria-label={`ویرایش گزارش ${report.title}`}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                                ویرایش
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeleting(report)}
                                className="h-8 rounded-lg text-xs text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 ms-auto"
                                aria-label={`حذف گزارش ${report.title}`}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                                حذف
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* دیالوگ‌ها */}
      <ReportFormDialog open={formOpen} onOpenChange={setFormOpen} editing={editing} preset={slotPreset} />
      <ReportDetailDialog report={detail} onOpenChange={(o) => !o && setDetail(null)} onEdit={openEdit} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent dir="rtl" className="glass-strong max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold">حذف گزارش؟</AlertDialogTitle>
            <AlertDialogDescription>
              «{deleting?.title}» برای همیشه حذف می‌شود و این عمل قابل بازگشت نیست. آمار داشبورد هم بلافاصله به‌روز خواهد شد.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl">انصراف</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="rounded-xl bg-rose-600 hover:bg-rose-500 text-white focus-visible:ring-rose-400"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              بله، حذف شود
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/** سربرگ هر هفته با نوار پیشرفت روزهای ثبت‌شده */
function WeekHeader({ week, filled, canEdit }: { week: number; filled: number; canEdit: boolean }) {
  const complete = filled >= TOTAL_DAYS_PER_WEEK;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative glass-strong rounded-2xl border border-brand-500/25 px-4 py-3.5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className="size-9 rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shrink-0 shadow-[0_0_18px_rgba(139,92,246,0.35)]"
          aria-hidden="true"
        >
          <CalendarRange className="size-4.5" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h3 className="font-bold text-[15px]">{weekLabel(week)}</h3>
          <span className="text-[11px] text-muted-foreground">
            {faNum(filled)} از {faNum(TOTAL_DAYS_PER_WEEK)} روز ثبت‌شده
          </span>
        </div>
        {complete && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            هفته تکمیل شد
          </span>
        )}
        <div className="ms-auto flex items-center gap-2 min-w-[150px]">
          <div className="h-1.5 rounded-full bg-foreground/8 overflow-hidden flex-1" role="presentation">
            <motion.div
              initial={{ width: 0 }}
              whileInView={{ width: `${Math.min(100, (filled / TOTAL_DAYS_PER_WEEK) * 100)}%` }}
              viewport={{ once: true }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
              className="h-full rounded-full bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee]"
            />
          </div>
          <span className="text-[11px] font-bold text-brand-soft whitespace-nowrap">
            {faNum(Math.round((filled / TOTAL_DAYS_PER_WEEK) * 100))}٪
          </span>
        </div>
      </div>
      {canEdit && !complete && (
        <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground/85">
          روزهای خالی این هفته را ثبت کنید؛ کافی است روی هر روز بزنید و کار همان روز را بنویسید.
        </p>
      )}
    </motion.div>
  );
}

/** روز خالی هفته — برای مالک با یک کلیک پر می‌شود؛ برای بقیه فقط اطلاع‌رسانی */
function EmptySlot({
  week,
  day,
  date,
  mode,
  onAdd,
}: {
  week: number;
  day: number;
  date: string;
  mode: "owner" | "guest" | "viewer";
  onAdd: () => void;
}) {
  const locked = mode !== "owner";
  const icon = locked ? <LockKeyhole className="size-3.5" /> : <CirclePlus className="size-3.5" />;
  const text =
    mode === "owner"
      ? "هنوز فعالیتی برای این روز ثبت نشده است."
      : mode === "guest"
        ? "برای دیدن و ثبت این روز، وارد حساب شوید."
        : "ثبت فعالیت این روز فقط توسط مالک سایت انجام می‌شود.";
  const chip =
    mode === "owner" ? (
      <>
        <Plus className="size-3.5" aria-hidden="true" />
        ثبت فعالیت این روز
      </>
    ) : mode === "guest" ? (
      <>
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        ورود / ثبت‌نام
      </>
    ) : (
      <>
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        فقط مالک سایت
      </>
    );

  /*
   * روز خالی — برای مالک و مهمان یک دکمهٔ واقعی است (ثبت فعالیت / بازکردن
   * فرم ثبت‌نام)؛ برای کاربرِ واردشدهٔ غیرمالک فقط یک کارت اطلاع‌رسانی بدون
   * تعامل است تا دکمهٔ بدون عملکرد نداشته باشیم.
   */
  const interactive = mode !== "viewer";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      role="listitem"
      className="relative ps-10 sm:ps-12"
    >
      <span
        className="absolute start-0 top-6 size-7 rounded-full border-2 border-dashed border-white/25 flex items-center justify-center text-muted-foreground bg-background"
        aria-hidden="true"
      >
        {icon}
      </span>

      <div
        role={interactive ? undefined : "note"}
        aria-label={
          mode === "owner"
            ? `ثبت فعالیت برای ${dayLabel(week, day)}`
            : mode === "guest"
              ? `ثبت‌نام برای ${dayLabel(week, day)}`
              : `${dayLabel(week, day)} — خالی`
        }
        onClick={interactive ? onAdd : undefined}
        className={cn(
          "group w-full text-start rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60",
          interactive && "cursor-pointer"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h3 className="font-bold text-[14px] text-foreground/75 group-hover:text-foreground transition-colors">
              {dayLabel(week, day)}
            </h3>
            <p className="text-[12px] text-muted-foreground">{text}</p>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] text-muted-foreground/75">
              <Calendar className="size-3" aria-hidden="true" />
              {formatJalaliLong(date)}
            </span>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
              mode === "owner"
                ? "text-brand-soft group-hover:text-foreground"
                : "text-muted-foreground/85"
            )}
          >
            {chip}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

const STATUS_STYLES_BAR: Record<ActivityStatus, string> = {
  completed: "from-emerald-400 to-teal-400",
  "in-progress": "from-amber-400 to-orange-400",
  planned: "from-sky-400 to-cyan-400",
};

/**
 * قفل مشاهدهٔ گزارش‌ها — کارت «برای مشاهدهٔ گزارش‌ها ثبت‌نام کنید».
 * همهٔ هفته‌ها (حتی هفتهٔ پیش‌فرض) برای مهمان‌ها پشت این قفل نمایش داده می‌شود؛
 * با ثبت‌نام/ورود، همان هفته‌ای که کاربر خواسته بود خودکار باز می‌شود.
 */
function LockedReportsGate({
  onOpenAuth,
}: {
  onOpenAuth: (mode: "signin" | "signup") => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      aria-live="polite"
      className="relative glass rounded-3xl border border-brand-500/30 px-6 py-10 sm:py-12 flex flex-col items-center text-center gap-4 overflow-hidden"
    >
      <span
        className="absolute inset-0 bg-gradient-to-b from-brand-500/10 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <motion.span
        initial={{ scale: 0.7, rotate: -6 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 240, damping: 16, delay: 0.08 }}
        className="size-14 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_14px_40px_-10px_rgba(139,92,246,0.8)]"
        aria-hidden="true"
      >
        <LockKeyhole className="size-7" />
      </motion.span>

      <div className="flex flex-col gap-1.5 relative">
        <h3 className="text-[16px] font-extrabold">برای مشاهدهٔ گزارش‌ها ثبت‌نام کنید</h3>
        <p className="text-[12.5px] leading-6 text-muted-foreground">
          ثبت‌نام چند ثانیه بیشتر طول نمی‌کشد
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 mt-1 relative">
        <Button
          type="button"
          onClick={() => onOpenAuth("signup")}
          className="h-10 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0 shadow-[0_10px_30px_-10px_rgba(139,92,246,0.8)]"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          ثبت‌نام کنید
        </Button>
        <Button
          type="button"
          onClick={() => onOpenAuth("signin")}
          variant="outline"
          className="h-10 rounded-xl glass"
        >
          <LogIn className="size-4" aria-hidden="true" />
          ورود
        </Button>
      </div>

    </motion.div>
  );
}
