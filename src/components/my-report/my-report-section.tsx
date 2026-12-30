"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Clock,
  FilePlus2,
  Loader2,
  LockKeyhole,
  LogIn,
  NotebookPen,
  Send,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SectionHeading } from "@/components/shared/section-heading";
import { getAccessToken, useAuthStore } from "@/lib/auth-client";
import { openAuthDialog } from "@/lib/auth-dialog";
import { faNum, formatJalaliLong, todayISO } from "@/lib/jalaali";
import { cn } from "@/lib/utils";

/**
 * بخش «ساخت گزارش کار من» — بخش شخصی هر کاربرِ ثبت‌نام‌شده.
 *
 *  · مهمان‌ها → کارت قفل ثبت‌نام (مثل گیت گزارش‌ها)
 *  · کاربر واردشده → فرم ثبت گزارش + فهرست گزارش‌های خودش
 *
 * گزارش‌ها روی Supabase (جدول user_reports) ذخیره می‌شوند و به *حسابِ*
 * کاربر وصل‌اند؛ یعنی اگر از دستگاه دیگری وارد شود، گزارش‌هایش همین‌جا هستند.
 * این بخش ربطی به گزارش‌های اصلی سایت ندارد — نوشتن روی محتوای اصلی همچنان
 * فقط از حساب مالک پذیرفته می‌شود.
 */

interface MyReport {
  id: string;
  date: string;
  title: string;
  hours: number | null;
  content: string;
  createdAt: number;
}

const CONTENT_PREVIEW = 240;

export function MyReportSection() {
  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);

  const [items, setItems] = useState<MyReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  /* فرم ثبت گزارش جدید */
  const [date, setDate] = useState(todayISO());
  const [title, setTitle] = useState("");
  const [hours, setHours] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<MyReport | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  /** بارگذاری گزارش‌های کاربر از سرور */
  const load = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      setItems([]);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/my-reports", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reports?: MyReport[];
        message?: string;
      } | null;
      if (res.ok && body?.ok && Array.isArray(body.reports)) {
        setItems(body.reports);
      } else if (res.status === 401) {
        /* نشست منقضی — کاربر باید دوباره وارد شود */
        setItems([]);
      } else {
        setLoadError(body?.message ?? "گزارش‌های شما الان در دسترس نیست؛ دوباره تلاش کنید.");
      }
    } catch {
      setLoadError("ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کنید.");
    } finally {
      setLoading(false);
    }
  }, []);

  /* با ورود/خروج، گزارش‌های همان حساب لود می‌شود */
  useEffect(() => {
    if (authStatus !== "ready") return;
    if (user) void load();
    else {
      setItems([]);
      setLoadError(null);
    }
  }, [user?.id, authStatus, load]);

  /** ذخیرهٔ گزارش جدید */
  const submit = async () => {
    if (!user) {
      openAuthDialog({
        mode: "signup",
        reason: "برای ذخیرهٔ گزارش‌های خود، اول حساب بسازید.",
        after: () => void load(),
      });
      return;
    }
    const t = title.trim();
    const c = content.trim();
    if (!t) {
      toast.error("عنوان گزارش را بنویس.");
      return;
    }
    if (!c) {
      toast.error("متن گزارش را بنویس؛ حتی چند خط کافی است.");
      return;
    }
    let hoursValue: number | null = null;
    if (hours.trim()) {
      const n = Number(hours.trim());
      if (!Number.isFinite(n) || n < 0 || n > 24) {
        toast.error("مدت مطالعه باید عددی بین ۰ تا ۲۴ باشد.");
        return;
      }
      hoursValue = Math.round(n * 10) / 10;
    }

    setSubmitting(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        toast.error("نشست شما منقضی شده؛ دوباره وارد شوید.");
        return;
      }
      const res = await fetch("/api/my-reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ date, title: t, hours: hoursValue, content: c }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        report?: MyReport;
        message?: string;
      } | null;
      if (res.ok && body?.ok && body.report) {
        setItems((prev) => [body.report as MyReport, ...prev]);
        setTitle("");
        setHours("");
        setContent("");
        setDate(todayISO());
        toast.success("گزارش شما ذخیره شد؛ هر وقت برگردی همین‌جا منتظرت است.");
      } else if (res.status === 401) {
        toast.error("نشست شما منقضی شده؛ دوباره وارد شوید.");
      } else {
        toast.error(body?.message ?? "ذخیرهٔ گزارش انجام نشد؛ دوباره تلاش کنید.");
      }
    } catch {
      toast.error("ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  };

  /** حذف گزارش (فقط گزارش‌های خود کاربر) */
  const confirmDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      const token = await getAccessToken();
      const res = await fetch(`/api/my-reports?id=${encodeURIComponent(deleting.id)}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (res.ok && body?.ok) {
        setItems((prev) => prev.filter((r) => r.id !== deleting.id));
        toast.success("گزارش حذف شد.");
      } else {
        toast.error(body?.message ?? "حذف گزارش انجام نشد.");
      }
    } catch {
      toast.error("ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.");
    } finally {
      setDeletingBusy(false);
      setDeleting(null);
    }
  };

  /* ───────────── حالت‌های نمایش ───────────── */

  const heading = (
    <SectionHeading
      icon={FilePlus2}
      eyebrow="ساخت گزارش کار من"
      title="گزارش‌های خودت را بساز و ذخیره کن"
      description="این بخش مخصوص خودت است: کارهایی که هر روز انجام می‌دهی را ثبت کن؛ گزارش‌ها به حسابت وصل می‌شوند و هر وقت به سایت برگردی همین‌جا منتظرت هستند."
    />
  );

  /* نشست هنوز در حال بازیابی است */
  if (authStatus === "loading") {
    return (
      <section id="my-report" className="relative py-24 scroll-mt-24" dir="rtl" aria-label="ساخت گزارش کار من">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {heading}
          <div className="glass rounded-2xl py-14 flex flex-col items-center gap-3" role="status">
            <span className="size-6 rounded-full border-2 border-white/10 border-t-[#22d3ee] animate-spin" aria-hidden="true" />
            <p className="text-[12px] text-muted-foreground">در حال آماده‌سازی بخش گزارش‌های من…</p>
          </div>
        </div>
      </section>
    );
  }

  /* مهمان — قفل ثبت‌نام */
  if (!user) {
    return (
      <section id="my-report" className="relative py-24 scroll-mt-24" dir="rtl" aria-label="ساخت گزارش کار من">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {heading}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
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
              whileInView={{ scale: 1, rotate: 0 }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 240, damping: 16, delay: 0.08 }}
              className="size-14 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_14px_40px_-10px_rgba(139,92,246,0.8)]"
              aria-hidden="true"
            >
              <LockKeyhole className="size-7" />
            </motion.span>

            <div className="flex flex-col gap-1.5 relative">
              <h3 className="text-[16px] font-extrabold">برای ساختن گزارش کار خود ثبت‌نام کنید</h3>
              <p className="text-[12.5px] leading-6 text-muted-foreground">
                بعد از ثبت‌نام، گزارش‌هایت ذخیره می‌شوند و هر وقت به سایت برگردی همین‌جا هستند
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 mt-1 relative">
              <Button
                type="button"
                onClick={() =>
                  openAuthDialog({
                    mode: "signup",
                    reason: "برای ساختن گزارش کار خود، حساب بسازید.",
                    after: () => void load(),
                  })
                }
                className="h-10 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0 shadow-[0_10px_30px_-10px_rgba(139,92,246,0.8)]"
              >
                <Sparkles className="size-4" aria-hidden="true" />
                ثبت‌نام کنید
              </Button>
              <Button
                type="button"
                onClick={() =>
                  openAuthDialog({
                    mode: "signin",
                    reason: "برای دیدن گزارش‌های خود، وارد شوید.",
                    after: () => void load(),
                  })
                }
                variant="outline"
                className="h-10 rounded-xl glass"
              >
                <LogIn className="size-4" aria-hidden="true" />
                ورود
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
    );
  }

  /* کاربر واردشده — فرم + فهرست گزارش‌های خودش */
  return (
    <section id="my-report" className="relative py-24 scroll-mt-24 overflow-hidden" dir="rtl" aria-label="ساخت گزارش کار من">
      <div className="absolute top-1/3 start-0 size-[320px] rounded-full bg-[#22d3ee]/8 blur-[100px] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        {heading}

        {/* فرم ثبت گزارش جدید */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="glass rounded-3xl border border-brand-500/25 p-5 sm:p-6 mb-8"
        >
          <div className="flex items-center gap-3 mb-5">
            <span
              className="size-10 rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shrink-0 shadow-[0_0_18px_rgba(139,92,246,0.35)]"
              aria-hidden="true"
            >
              <NotebookPen className="size-5" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h3 className="font-bold text-[15px]">ثبت گزارش کار جدید</h3>
              <p className="text-[11px] text-muted-foreground">
                گزارش‌ها به حسابت متصل می‌شوند و از هر دستگاهی که وارد شوی در دسترس‌اند.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="grid sm:grid-cols-2 gap-4"
          >
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label htmlFor="my-report-title" className="text-xs font-medium text-muted-foreground">
                عنوان گزارش
              </label>
              <Input
                id="my-report-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="مثال: تمرین توابع و آرایه‌ها"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="my-report-date" className="text-xs font-medium text-muted-foreground">
                تاریخ گزارش
              </label>
              <Input
                id="my-report-date"
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="my-report-hours" className="text-xs font-medium text-muted-foreground">
                مدت مطالعه به ساعت (اختیاری)
              </label>
              <Input
                id="my-report-hours"
                type="number"
                dir="ltr"
                min={0}
                max={24}
                step={0.5}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="مثلاً 2.5"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label htmlFor="my-report-content" className="text-xs font-medium text-muted-foreground">
                گزارش کار
              </label>
              <Textarea
                id="my-report-content"
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                maxLength={6000}
                placeholder="امروز چه کارهایی انجام دادی؟ چه چیزهایی یاد گرفتی؟ کدام بخش سخت بود و چطور حلش کردی؟"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-muted-foreground">
                بعد از ذخیره، گزارش بلافاصله در فهرست پایین می‌آید.
              </p>
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0 shadow-[0_10px_30px_-10px_rgba(139,92,246,0.8)]"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="size-4" aria-hidden="true" />
                )}
                {submitting ? "در حال ذخیره…" : "ذخیره گزارش"}
              </Button>
            </div>
          </form>
        </motion.div>

        {/* فهرست گزارش‌های کاربر */}
        <h3 className="flex items-center gap-2 font-bold text-[15px] mb-4">
          <NotebookPen className="size-4.5 text-brand-soft" aria-hidden="true" />
          گزارش‌های من
          {items.length > 0 && (
            <span className="rounded-full bg-foreground/8 px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
              {faNum(items.length)}
            </span>
          )}
        </h3>

        {loading && items.length === 0 ? (
          <div className="glass rounded-2xl py-12 flex flex-col items-center gap-3" role="status">
            <span className="size-6 rounded-full border-2 border-white/10 border-t-[#22d3ee] animate-spin" aria-hidden="true" />
            <p className="text-[12px] text-muted-foreground">در حال بازکردن گزارش‌های شما…</p>
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="glass rounded-2xl px-5 py-6 flex flex-col items-center gap-3 text-center"
          >
            <AlertTriangle className="size-5 text-amber-300" aria-hidden="true" />
            <p className="text-[12.5px] text-muted-foreground">{loadError}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void load()}
              className="h-9 rounded-xl glass"
            >
              تلاش دوباره
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div
            role="status"
            className="glass rounded-2xl px-5 py-10 flex flex-col items-center gap-2.5 text-center"
          >
            <span
              className="size-11 rounded-xl bg-foreground/5 border border-white/10 flex items-center justify-center text-brand-soft"
              aria-hidden="true"
            >
              <NotebookPen className="size-5" />
            </span>
            <p className="text-[14px] font-bold">هنوز گزارشی نساخته‌ای</p>
            <p className="text-[12px] leading-6 text-muted-foreground max-w-md">
              اولین گزارش کارت را از فرم بالا ثبت کن؛ ذخیره می‌شود و هر وقت به سایت برگردی همین‌جا خواهد بود.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {items.map((r, i) => {
              const open = expandedId === r.id;
              const long = r.content.length > CONTENT_PREVIEW;
              return (
                <motion.article
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.45, delay: Math.min(i * 0.04, 0.2), ease: [0.22, 1, 0.36, 1] }}
                  role="listitem"
                  className="glass card-hover rounded-2xl p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
                    <h4 className="font-bold text-[14.5px] leading-6">{r.title}</h4>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/6 px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground">
                        <Calendar className="size-3" aria-hidden="true" />
                        {formatJalaliLong(r.date)}
                      </span>
                      {r.hours != null && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/12 border border-brand-500/25 px-2.5 py-1 text-[10.5px] font-bold text-brand-soft">
                          <Clock className="size-3" aria-hidden="true" />
                          {faNum(r.hours)} ساعت
                        </span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleting(r)}
                        className="h-8 rounded-lg text-xs text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 ms-auto"
                        aria-label={`حذف گزارش ${r.title}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        حذف
                      </Button>
                    </div>
                  </div>

                  <p
                    className={cn(
                      "text-[13px] leading-6 text-foreground/85 whitespace-pre-wrap",
                      !open && long && "line-clamp-4"
                    )}
                  >
                    {r.content}
                  </p>

                  {long && (
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : r.id)}
                      aria-expanded={open}
                      className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-brand-soft hover:text-foreground transition-colors"
                    >
                      <ChevronDown
                        className={cn("size-3.5 transition-transform", open && "rotate-180")}
                        aria-hidden="true"
                      />
                      {open ? "بستن گزارش" : "نمایش کامل"}
                    </button>
                  )}
                </motion.article>
              );
            })}
          </div>
        )}
      </div>

      {/* تأیید حذف */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent dir="rtl" className="bg-popover border-white/10 rounded-2xl max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold">حذف این گزارش؟</AlertDialogTitle>
            <AlertDialogDescription>
              «{deleting?.title}» برای همیشه از گزارش‌های شما حذف می‌شود و قابل بازگشت نیست.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl">انصراف</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmDelete()}
              disabled={deletingBusy}
              className="rounded-xl bg-rose-600 hover:bg-rose-500 text-white focus-visible:ring-rose-400"
            >
              {deletingBusy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              بله، حذف شود
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
