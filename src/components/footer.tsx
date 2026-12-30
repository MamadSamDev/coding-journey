"use client";

import { useRef, useState } from "react";
import {
  Check,
  Code2,
  Instagram,
  Lightbulb,
  Loader2,
  RotateCcw,
  Send,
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
import { useAppStore } from "@/lib/store";
import { useCanEdit } from "@/lib/auth-client";
import { isoToJalali, faNum } from "@/lib/jalaali";

/** آیکون تلگرام (lucide آیکون برند تلگرام ندارد — مسیر رسمی سیمبل-آیکونز) */
function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.03.01-.14-.065-.198l-.278-.023c-.093-.006-.22.02-.352.086-.222.112-2.293 1.46-3.25 2.277-.29.247-.56.38-.816.372-.283-.007-.76-.12-1.14-.222-.462-.12-.827-.184-.8-.388.015-.106.24-.215.664-.432 2.572-1.297 4.287-2.154 5.146-2.571.246-.12.472-.184.66-.19z" />
    </svg>
  );
}

/* راه‌های ارتباطی پشتیبانی */
const TELEGRAM_URL = "https://t.me/+989302854356";
const INSTAGRAM_URL = "https://instagram.com/3amadati";
const SUPPORT_PHONE = "09302854356";
const SUPPORT_INSTA_ID = "@3amadati";

/* محدودیت‌های فرم پیشنهاد */
const NAME_MAX = 80;
const CONTACT_MAX = 120;
const MESSAGE_MAX = 2000;

const fieldCls =
  "w-full rounded-xl border border-white/10 bg-foreground/[0.04] px-3.5 text-[13px] text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-brand-500/60 focus:ring-2 focus:ring-brand-500/20";

export function Footer() {
  const restoreSamples = useAppStore((s) => s.restoreSamples);
  const canEdit = useCanEdit();
  const [confirm, setConfirm] = useState(false);
  const year = isoToJalali(new Date().toISOString().slice(0, 10)).jy;

  /* فرم ثبت پیشنهادات */
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const sentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const submitSuggestion = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;

    const text = message.trim();
    if (text.length < 3) {
      toast.error("متن پیشنهاد خیلی کوتاه است؛ کمی بیشتر بنویس.");
      return;
    }

    /* honeypot — اگر پر شده باشد یعنی ربات است */
    const honeypot =
      (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";

    setSending(true);
    try {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim().slice(0, NAME_MAX),
          contact: contact.trim().slice(0, CONTACT_MAX),
          message: text.slice(0, MESSAGE_MAX),
          website: honeypot,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        toast.error(data.message ?? "ارسال پیشنهاد انجام نشد؛ کمی بعد دوباره تلاش کن.");
        return;
      }
      setName("");
      setContact("");
      setMessage("");
      setSent(true);
      if (sentTimer.current) clearTimeout(sentTimer.current);
      sentTimer.current = setTimeout(() => setSent(false), 3000);
      toast.success("پیشنهادت ثبت شد؛ ممنون!");
    } catch {
      toast.error("ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کن.");
    } finally {
      setSending(false);
    }
  };

  return (
    <footer className="relative mt-auto border-t border-white/6 glass" dir="rtl">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col gap-7">
        {/* ── پنل ثبت پیشنهادات ─────────────────────────────── */}
        <section
          aria-label="ثبت پیشنهادات"
          className="rounded-3xl glass-strong border border-white/10 p-5 sm:p-7 shadow-[0_20px_60px_-32px_rgba(139,92,246,0.5)]"
        >
          <div className="grid gap-5 lg:grid-cols-[1fr_1.45fr] lg:gap-9 items-start">
            {/* معرفی */}
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center gap-2.5">
                <span className="size-10 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_8px_24px_-8px_rgba(139,92,246,0.7)]">
                  <Lightbulb className="size-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <h3 className="text-[15px] font-extrabold">ثبت پیشنهادات</h3>
                  <span className="text-[11px] text-muted-foreground">نظرم را برای بهتر شدن سایت بنویس</span>
                </div>
              </div>
              <p className="text-xs leading-6 text-muted-foreground">
                ایده، نظر یا قابلیتی که دوست داری به سایت اضافه شود را بنویس. پیشنهادت
                مستقیم برای سازندهٔ سایت ارسال می‌شود و در به‌روزرسانی‌های بعدی روی آن
                کار می‌شود.
              </p>
              <ul className="flex flex-col gap-1.5 text-[11.5px] text-muted-foreground">
                <li className="inline-flex items-center gap-2">
                  <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                  بدون نیاز به ثبت‌نام یا ورود به حساب
                </li>
                <li className="inline-flex items-center gap-2">
                  <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                  ارسال مستقیم و خصوصی به سازندهٔ سایت
                </li>
                <li className="inline-flex items-center gap-2">
                  <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
                  کمک می‌کند نسخهٔ بعدی سایت بهتر شود
                </li>
              </ul>
            </div>

            {/* فرم */}
            <form onSubmit={submitSuggestion} className="flex flex-col gap-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="sug-name" className="sr-only">نام (اختیاری)</label>
                  <input
                    id="sug-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={NAME_MAX}
                    placeholder="نام (اختیاری)"
                    className={`h-10 ${fieldCls}`}
                  />
                </div>
                <div>
                  <label htmlFor="sug-contact" className="sr-only">ایمیل یا آیدی تلگرام (اختیاری)</label>
                  <input
                    id="sug-contact"
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    maxLength={CONTACT_MAX}
                    placeholder="ایمیل یا آیدی تلگرام (اختیاری)"
                    className={`h-10 ${fieldCls}`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="sug-message" className="sr-only">متن پیشنهاد</label>
                <textarea
                  id="sug-message"
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={MESSAGE_MAX}
                  rows={4}
                  placeholder="پیشنهادت را این‌جا بنویس… (ایده، قابلیت جدید، اصلاح یا هر چیزی که فکر می‌کنی سایت بهتر شود)"
                  className={`${fieldCls} py-3 min-h-[104px] resize-y leading-6`}
                />
              </div>
              {/* honeypot — ربات‌ها پرش می‌کنند؛ انسان خالی می‌گذارد */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="text-[10.5px] leading-4 text-muted-foreground/80 max-w-[16rem]">
                  پیشنهادها فقط برای سازندهٔ سایت نمایش داده می‌شوند و عمومی نیستند.
                </span>
                <Button
                  type="submit"
                  disabled={sending}
                  className="h-10 px-5 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white shadow-[0_8px_24px_-10px_rgba(139,92,246,0.8)] hover:opacity-90 active:scale-95 transition"
                >
                  {sending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : sent ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : (
                    <Send className="size-4" aria-hidden="true" />
                  )}
                  {sending ? "در حال ارسال…" : sent ? "ثبت شد" : "ارسال پیشنهاد"}
                </Button>
              </div>
              {message.length > MESSAGE_MAX - 200 && (
                <span className="text-[10.5px] text-muted-foreground text-end">
                  {faNum(message.length)} / {faNum(MESSAGE_MAX)}
                </span>
              )}
            </form>
          </div>
        </section>

        {/* ── لوگو، پشتیبانی، سازنده ────────────────────────── */}
        <div className="flex flex-col lg:flex-row items-center lg:items-start justify-between gap-7">
          {/* لوگو */}
          <div className="flex items-center gap-2.5">
            <span className="size-8 rounded-lg bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white">
              <Code2 className="size-4" aria-hidden="true" />
            </span>
            <span className="font-bold text-sm">مسیر یادگیری</span>
          </div>

          {/* راهنمایی و پشتیبانی */}
          <div className="flex flex-col items-start gap-2.5">
            <span className="text-[13px] font-bold text-foreground/95">راهنمایی و پشتیبانی</span>
            <p className="text-[11px] leading-5 text-muted-foreground text-start">
              سوالی داری یا به راهنمایی نیاز داری؟ از این دو راه در دسترس‌ام:
            </p>
            <div className="flex flex-wrap items-center justify-start gap-2">
              <a
                href={TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="تلگرام — راهنمایی و پشتیبانی"
                className="group inline-flex items-center gap-2 rounded-xl glass px-3.5 h-10 hover:border-brand-500/50 hover:-translate-y-0.5 active:scale-95 transition-all"
              >
                <TelegramIcon className="size-4.5 text-[#229ED9]" />
                <span className="text-xs font-medium">تلگرام</span>
                <span
                  dir="ltr"
                  className="text-xs font-mono text-muted-foreground group-hover:text-foreground transition-colors"
                >
                  {SUPPORT_PHONE}
                </span>
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="اینستاگرام — راهنمایی و پشتیبانی"
                className="group inline-flex items-center gap-2 rounded-xl glass px-3.5 h-10 hover:border-brand-500/50 hover:-translate-y-0.5 active:scale-95 transition-all"
              >
                <Instagram className="size-4.5 text-[#E1306C]" />
                <span className="text-xs font-medium">اینستاگرام</span>
                <span
                  dir="ltr"
                  className="text-xs font-mono text-muted-foreground group-hover:text-foreground transition-colors"
                >
                  {SUPPORT_INSTA_ID}
                </span>
              </a>
            </div>
          </div>

          {/* سال و سازنده */}
          <div className="flex flex-col items-start lg:items-end gap-1">
            <span className="text-[11px] text-muted-foreground font-mono">
              {faNum(year)}
            </span>
            <span className="text-[11px] text-muted-foreground" dir="rtl">
              سازندهٔ این سایت:{" "}
              <span className="font-semibold text-foreground/80" dir="ltr">
                Mamad Sam Adati
              </span>
            </span>
          </div>
        </div>

        {canEdit && (
          <div className="flex justify-center lg:justify-end border-t border-white/6 pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirm(true)}
              className="h-8 rounded-lg text-[11px] text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              بازنشانی داده‌های نمونه
            </Button>
          </div>
        )}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" aria-hidden="true" />

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent dir="rtl" className="glass-strong max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold">بازنشانی داده‌های نمونه؟</AlertDialogTitle>
            <AlertDialogDescription>
              همه داده‌های فعلی با گزارش‌ها و نقشه راه نمونهٔ اولیه جایگزین می‌شود. این کار برای شروع دوبارهٔ نمایش دمو مناسب است.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl">انصراف</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                restoreSamples();
                setConfirm(false);
                toast.success("داده‌های نمونه بازنشانی شد");
              }}
              className="rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90"
            >
              بازنشانی
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </footer>
  );
}
