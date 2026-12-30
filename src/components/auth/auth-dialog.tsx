"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Code2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  resendVerification,
  signIn,
  signInWithGoogle,
  signUp,
  useAuthStore,
  type AuthOutcome,
} from "@/lib/auth-client";
import { useAuthDialog, type AuthDialogMode } from "@/lib/auth-dialog";
import { passwordScore, STRENGTH_COLOR, STRENGTH_LABEL } from "@/lib/password-strength";
import { cn } from "@/lib/utils";

/**
 * دیالوگ ورود / ثبت‌نام همان‌جایی — دقیقاً همان فرم حرفه‌ای صفحهٔ احراز
 * هویت، اما فشرده‌تر و در قالب مودال شیشه‌ای. با کلیک روی هفته‌ها، دکمهٔ
 * ورود ناوبار یا ایستگاه‌های نقشهٔ راه برای مهمان‌ها باز می‌شود و بعد از
 * موفقیت، همان کاری که کاربر می‌خواست (مثلاً بازشدن همان هفته) خودکار انجام
 * می‌شود.
 */

export function AuthDialog() {
  const open = useAuthDialog((s) => s.open);
  const mode0 = useAuthDialog((s) => s.mode);
  const reason = useAuthDialog((s) => s.reason);
  const closeAuth = useAuthDialog((s) => s.closeAuth);
  const runAfter = useAuthDialog((s) => s.runAfter);

  const [mode, setMode] = useState<AuthDialogMode>(mode0);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [verifyInfo, setVerifyInfo] = useState("");

  const googleEnabled = useAuthStore((s) => s.googleEnabled);
  const authAvailable = useAuthStore((s) => s.authAvailable);

  /* هر بار باز شدن، از حالت خواسته‌شده شروع می‌شود */
  useEffect(() => {
    if (open) {
      setMode(mode0);
      setFieldErrors({});
      setVerifyInfo("");
      setShake(0);
    }
  }, [open, mode0]);

  /* کاربر اگر از مسیر دیگری وارد شد، دیالوگ خودکار بسته شود */
  useEffect(() => {
    const unsub = useAuthStore.subscribe((s, prev) => {
      if (s.user?.id && s.user.id !== prev.user?.id && useAuthDialog.getState().open) {
        runAfter();
      }
    });
    return () => unsub();
  }, [runAfter]);

  const score = useMemo(() => passwordScore(password), [password]);

  const switchMode = (m: AuthDialogMode) => {
    setMode(m);
    setFieldErrors({});
    setVerifyInfo("");
  };

  const fail = (message: string) => {
    toast.error(message);
    setShake((v) => v + 1);
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (mode === "signup") {
      if (firstName.trim().length < 2) errs.firstName = "نام را کامل بنویسید (حداقل ۲ حرف).";
      if (lastName.trim().length < 2) errs.lastName = "نام خانوادگی را کامل بنویسید (حداقل ۲ حرف).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) errs.email = "ایمیل معتبر نیست.";
    if (password.length < 8) errs.password = "رمز عبور حداقل ۸ کاراکتر باشد.";
    else if (mode === "signup" && passwordScore(password) < 2)
      errs.password = "رمز قوی‌تر بگذارید: حرف بزرگ، عدد یا نماد اضافه کنید.";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const afterAuth = (outcome: AuthOutcome) => {
    if (!outcome.ok) {
      fail(outcome.message);
      return;
    }
    if (outcome.needsVerification) {
      setVerifyInfo(email.trim());
      return;
    }
    toast.success(`خوش آمدی ${outcome.user.firstName || outcome.user.fullName}! 🎉`);
    /* بستن دیالوگ + اجرای همان کاری که کاربر می‌خواست */
    runAfter();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!validate()) {
      setShake((v) => v + 1);
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const outcome = await signUp({ firstName, lastName, email, password });
        afterAuth(outcome);
      } else {
        const outcome = await signIn({ email, password });
        afterAuth(outcome);
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    const r = await resendVerification(email.trim() || verifyInfo);
    toast[r.ok ? "success" : "error"](r.message);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) closeAuth();
      }}
    >
      <DialogContent
        showCloseButton={!busy}
        onInteractOutside={(e) => busy && e.preventDefault()}
        onEscapeKeyDown={(e) => busy && e.preventDefault()}
        className="panel-solid rounded-3xl border-white/12 p-0 gap-0 w-[min(440px,calc(100vw-2rem))] max-h-[92dvh] overflow-y-auto shadow-[0_40px_120px_-30px_rgba(139,92,246,0.55)]"
      >
        <div className="p-6 sm:p-7">
          <DialogTitle className="sr-only">ورود یا ثبت‌نام</DialogTitle>
          <DialogDescription className="sr-only">فرم ورود و ثبت‌نام در مسیر یادگیری</DialogDescription>

          <motion.div
            key={shake}
            animate={shake > 0 ? { x: [0, -9, 9, -5, 5, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="flex flex-col gap-5"
          >
            {/* سربرگ */}
            <div className="flex flex-col items-center text-center gap-2.5">
              <motion.span
                initial={{ scale: 0.7, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
                className="size-12 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_10px_30px_-8px_rgba(139,92,246,0.8)]"
              >
                <Code2 className="size-6" aria-hidden="true" />
              </motion.span>
              <h2 className="text-lg font-extrabold">
                {mode === "signup" ? "ساخت حساب کاربری" : "ورود به مسیر یادگیری"}
              </h2>
              {reason ? (
                <motion.p
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-1.5 rounded-xl border border-brand-500/30 bg-brand-500/12 px-3 py-1.5 text-[11.5px] leading-5 text-brand-soft"
                >
                  <Lock className="size-3.5 shrink-0" aria-hidden="true" />
                  {reason}
                </motion.p>
              ) : (
                <p className="text-[12px] text-muted-foreground leading-5">
                  {mode === "signup"
                    ? "نام، نام خانوادگی، ایمیل و رمز عبور را وارد کن تا مسیر یادگیری‌ات شخصی شود."
                    : "با ایمیل و رمز عبور وارد شو یا از گوگل استفاده کن."}
                </p>
              )}
            </div>

            {/* سوییچ ورود / ثبت‌نام */}
            <div
              className="relative grid grid-cols-2 gap-1 rounded-2xl bg-foreground/5 p-1"
              role="tablist"
              aria-label="انتخاب حالت ورود یا ثبت‌نام"
            >
              {(["signin", "signup"] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchMode(m)}
                    className={cn(
                      "relative z-10 rounded-xl py-2 text-[12.5px] font-bold transition-colors",
                      active ? "text-white" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-dialog-mode-pill"
                        className="absolute inset-0 -z-10 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] shadow-[0_4px_16px_-4px_rgba(139,92,246,0.6)]"
                        transition={{ type: "spring", stiffness: 400, damping: 32 }}
                      />
                    )}
                    {m === "signin" ? "ورود" : "ثبت‌نام"}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {verifyInfo ? (
                <motion.div
                  key="verify"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="flex flex-col items-center gap-4 text-center py-2"
                >
                  <span className="size-14 rounded-full bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                    <MailCheck className="size-7" aria-hidden="true" />
                  </span>
                  <p className="text-[12.5px] leading-6 text-foreground/85">
                    یک لینک تأیید به <span className="font-bold text-brand-soft" dir="ltr">{verifyInfo}</span> فرستادیم.
                    بعد از بازکردن لینک، دوباره وارد شو.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button type="button" onClick={resend} variant="outline" className="rounded-xl glass h-9">
                      ارسال دوباره ایمیل
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        setVerifyInfo("");
                        switchMode("signin");
                      }}
                      className="rounded-xl h-9 bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0"
                    >
                      رفتن به ورود
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28 }}
                  onSubmit={onSubmit}
                  noValidate
                  className="flex flex-col gap-3.5"
                >
                  {mode === "signup" && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <DialogField label="نام" icon={User} error={fieldErrors.firstName}>
                        <Input
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="مثلاً محمد"
                          autoComplete="given-name"
                          aria-invalid={!!fieldErrors.firstName}
                          className="h-10 rounded-xl ps-9 bg-background/40"
                        />
                      </DialogField>
                      <DialogField label="نام خانوادگی" icon={User} error={fieldErrors.lastName}>
                        <Input
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="مثلاً صمدی"
                          autoComplete="family-name"
                          aria-invalid={!!fieldErrors.lastName}
                          className="h-10 rounded-xl ps-9 bg-background/40"
                        />
                      </DialogField>
                    </div>
                  )}

                  <DialogField label="ایمیل" icon={Mail} error={fieldErrors.email}>
                    <Input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      aria-invalid={!!fieldErrors.email}
                      className="h-10 rounded-xl ps-9 text-start bg-background/40"
                    />
                  </DialogField>

                  <div className="flex flex-col gap-1.5">
                    <DialogField
                      label="رمز عبور"
                      icon={Lock}
                      error={fieldErrors.password}
                      trailing={
                        <button
                          type="button"
                          onClick={() => setShowPw((v) => !v)}
                          aria-label={showPw ? "پنهان‌کردن رمز" : "نمایش رمز"}
                          className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {showPw ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                        </button>
                      }
                    >
                      <Input
                        type={showPw ? "text" : "password"}
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        aria-invalid={!!fieldErrors.password}
                        className="h-10 rounded-xl ps-9 pe-10 text-start bg-background/40"
                      />
                    </DialogField>
                    {mode === "signup" && password.length > 0 && (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex gap-1.5" role="presentation">
                          {[0, 1, 2, 3].map((i) => (
                            <span
                              key={i}
                              className={cn(
                                "h-1.5 flex-1 rounded-full transition-colors",
                                i < score ? STRENGTH_COLOR[score] : "bg-foreground/10"
                              )}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] text-muted-foreground w-14 text-start">
                          {STRENGTH_LABEL[score]}
                        </span>
                      </div>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={busy}
                    className="mt-1 h-11 rounded-xl text-[13.5px] font-bold bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0 shadow-[0_10px_30px_-10px_rgba(139,92,246,0.8)] active:scale-[0.98] transition"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        لطفاً صبر کن…
                      </>
                    ) : (
                      <>
                        {mode === "signup" && <Sparkles className="size-4" aria-hidden="true" />}
                        {mode === "signin" && <KeyRound className="size-4" aria-hidden="true" />}
                        {mode === "signup" ? "ساخت حساب" : "ورود به حساب"}
                      </>
                    )}
                  </Button>

                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground" role="separator">
                    <span className="h-px flex-1 bg-foreground/10" />
                    یا
                    <span className="h-px flex-1 bg-foreground/10" />
                  </div>

                  <Button
                    type="button"
                    disabled={googleEnabled === false}
                    title={googleEnabled === false ? "ورود با گوگل هنوز فعال نشده" : undefined}
                    onClick={() => signInWithGoogle("/")}
                    variant="outline"
                    className="h-11 rounded-xl glass border-white/12 text-[13px] font-semibold hover:bg-foreground/6 hover:border-brand-500/40 disabled:opacity-45"
                  >
                    <GoogleIcon className="size-4" />
                    {mode === "signup" ? "ثبت‌نام با گوگل" : "ورود با گوگل"}
                  </Button>

                  {authAvailable === false && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[11px] leading-5 px-3 py-2 text-center">
                      سرویس احراز هویت در دسترس نیست؛ پروژهٔ Supabase ممکن است متوقف شده باشد.
                    </p>
                  )}

                  <p className="text-center text-[11.5px] text-muted-foreground mt-0.5">
                    {mode === "signin" ? "حساب نداری؟" : "قبلاً ثبت‌نام کرده‌ای؟"}{" "}
                    <button
                      type="button"
                      onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
                      className="font-bold text-brand-soft hover:text-foreground transition-colors"
                    >
                      {mode === "signin" ? "ثبت‌نام کن" : "وارد شو"}
                    </button>
                  </p>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground pt-1 border-t border-white/6">
              <ShieldCheck className="size-3.5 text-emerald-400/80" aria-hidden="true" />
              رمزها به‌صورت رمزنگاری‌شده روی Supabase Auth نگهداری می‌شوند
            </div>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* فیلد فرم دیالوگ — برچسب + آیکون + پیام خطا */
function DialogField({
  label,
  icon: Icon,
  error,
  trailing,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  error?: string;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-[11.5px] font-semibold text-foreground/90">
        {label}
        {error && <span className="text-[10px] font-normal text-rose-300">{error}</span>}
      </span>
      <span className="relative block">
        <Icon className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
        {children}
        {trailing}
      </span>
    </label>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"
      />
    </svg>
  );
}
