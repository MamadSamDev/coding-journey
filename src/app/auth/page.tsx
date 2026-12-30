"use client";
 
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Braces,
  Calendar,
  Check,
  Code2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTypewriter } from "@/hooks/use-typewriter";
import {
  recoverPassword,
  resendVerification,
  signIn,
  signInWithGoogle,
  signUp,
  useAuthStore,
  type AuthOutcome,
} from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { passwordScore, STRENGTH_COLOR, STRENGTH_LABEL } from "@/lib/password-strength";

type Mode = "signin" | "signup" | "recover" | "verify";

/* ---------------------------------------------------------------
 * صفحهٔ احراز هویت — الگوبرداری از بهترین فرم‌های دنیا
 * (Linear / Vercel / Supabase): تقسیم دو ستونی، انیمیشن‌های نرم،
 * اعتبارسنجی زنده و بازخورد واضح برای هر خطا.
 * --------------------------------------------------------------- */

export default function AuthPage() {
  return (
    <Suspense fallback={<AuthFallback />}>
      <AuthInner />
    </Suspense>
  );
}

function AuthFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="size-8 rounded-full border-2 border-white/10 border-t-[#22d3ee] animate-spin" aria-hidden="true" />
    </div>
  );
}

function AuthInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const initialMode = params.get("mode") === "signup" ? "signup" : "signin";

  /* راه‌اندازی لایهٔ احراز هویت (بازیابی نشست + بررسی سلامت سرویس و گوگل) */
  useEffect(() => {
    void useAuthStore.getState().init();
  }, []);

  const [mode, setMode] = useState<Mode>(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [sentTo, setSentTo] = useState("");
  const [recoverDone, setRecoverDone] = useState(false);

  const googleEnabled = useAuthStore((s) => s.googleEnabled);
  const authAvailable = useAuthStore((s) => s.authAvailable);

  const score = useMemo(() => passwordScore(password), [password]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setFieldErrors({});
    setRecoverDone(false);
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
    if (mode !== "recover") {
      if (password.length < 8) errs.password = "رمز عبور حداقل ۸ کاراکتر باشد.";
      else if (mode === "signup" && passwordScore(password) < 2)
        errs.password = "رمز قوی‌تر بگذارید: حرف بزرگ، عدد یا نماد اضافه کنید.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const afterAuth = (outcome: AuthOutcome) => {
    if (!outcome.ok) {
      fail(outcome.message);
      return;
    }
    if (outcome.needsVerification) {
      setSentTo(email.trim());
      switchMode("verify");
      return;
    }
    toast.success(`خوش آمدی ${outcome.user.firstName || outcome.user.fullName}! 🎉`);
    router.replace(next);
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
      } else if (mode === "signin") {
        const outcome = await signIn({ email, password });
        afterAuth(outcome);
      } else if (mode === "recover") {
        const r = await recoverPassword(email);
        if (r.ok) {
          setRecoverDone(true);
          toast.success(r.message);
        } else {
          fail(r.message);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    const r = await resendVerification(email.trim() || sentTo);
    toast[r.ok ? "success" : "error"](r.message);
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10">
      {/* پس‌زمینه */}
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute -top-32 -start-32 size-[420px] rounded-full bg-[#8b5cf6]/14 blur-[110px]" />
        <div className="absolute bottom-0 -end-24 size-[380px] rounded-full bg-[#22d3ee]/12 blur-[110px]" />
        <div className="absolute top-1/3 start-1/2 size-[300px] rounded-full bg-[#a78bfa]/10 blur-[100px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,to_rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <div className="w-full max-w-5xl grid lg:grid-cols-[1.1fr_1fr] gap-10 items-center">
        {/* پنل برند — فقط دسکتاپ */}
        <AuthBrandPanel />

        {/* کارت فرم */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[460px]"
        >
          <motion.div
            key={shake}
            animate={shake > 0 ? { x: [0, -10, 10, -6, 6, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="glass-strong rounded-3xl p-6 sm:p-8 shadow-[0_30px_80px_-30px_rgba(139,92,246,0.45)]"
          >
            {/* سربرگ */}
            <div className="flex flex-col items-center text-center gap-3 mb-6">
              <motion.span
                initial={{ scale: 0.7, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.15 }}
                className="size-14 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_10px_30px_-8px_rgba(139,92,246,0.8)]"
              >
                <Code2 className="size-7" aria-hidden="true" />
              </motion.span>
              <div>
                <h1 className="text-xl font-extrabold">
                  {mode === "signup" && "ساخت حساب کاربری"}
                  {mode === "signin" && "ورود به مسیر یادگیری"}
                  {mode === "recover" && "بازیابی رمز عبور"}
                  {mode === "verify" && "ایمیلت را تأیید کن"}
                </h1>
                <p className="mt-1.5 text-[12.5px] text-muted-foreground leading-5">
                  {mode === "signup" && "نام، نام خانوادگی، ایمیل و رمز عبور را وارد کن تا مسیر یادگیری‌ات شخصی شود."}
                  {mode === "signin" && "با ایمیل و رمز عبور وارد شو یا از گوگل استفاده کن."}
                  {mode === "recover" && "ایمیل حساب را بنویس تا لینک بازیابی برایت ارسال شود."}
                  {mode === "verify" && "برای فعال‌سازی حساب، لینک تأیید را از ایمیلت باز کن."}
                </p>
              </div>
            </div>

            {/* سوییچ ورود / ثبت‌نام */}
            {(mode === "signin" || mode === "signup") && (
              <div className="relative grid grid-cols-2 gap-1 rounded-2xl bg-foreground/5 p-1 mb-6" role="tablist" aria-label="انتخاب حالت ورود یا ثبت‌نام">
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
                        "relative z-10 rounded-xl py-2.5 text-[13px] font-bold transition-colors",
                        active ? "text-white" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-mode-pill"
                          className="absolute inset-0 -z-10 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] shadow-[0_4px_16px_-4px_rgba(139,92,246,0.6)]"
                          transition={{ type: "spring", stiffness: 400, damping: 32 }}
                        />
                      )}
                      {m === "signin" ? "ورود" : "ثبت‌نام"}
                    </button>
                  );
                })}
              </div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              {mode === "verify" ? (
                <motion.div
                  key="verify"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3 }}
                  className="flex flex-col items-center gap-4 text-center py-2"
                >
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.1 }}
                    className="size-16 rounded-full bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-300"
                  >
                    <MailCheck className="size-8" aria-hidden="true" />
                  </motion.span>
                  <p className="text-[13px] leading-6 text-foreground/85">
                    یک لینک تأیید به <span className="font-bold text-brand-soft" dir="ltr">{sentTo}</span> فرستادیم.
                    بعد از بازکردن لینک، دوباره وارد شو.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                    <Button type="button" onClick={resend} variant="outline" className="rounded-xl glass h-10">
                      <RotateCcw className="size-4" aria-hidden="true" />
                      ارسال دوباره ایمیل
                    </Button>
                    <Button
                      type="button"
                      onClick={() => switchMode("signin")}
                      className="rounded-xl h-10 bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0"
                    >
                      رفتن به ورود
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3 }}
                  onSubmit={onSubmit}
                  noValidate
                  className="flex flex-col gap-4"
                >
                  {mode === "signup" && (
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="نام" icon={User} error={fieldErrors.firstName} delay={0.05}>
                        <Input
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="مثلاً محمد"
                          autoComplete="given-name"
                          aria-invalid={!!fieldErrors.firstName}
                          className="h-11 rounded-xl ps-9 bg-background/40"
                        />
                      </Field>
                      <Field label="نام خانوادگی" icon={User} error={fieldErrors.lastName} delay={0.1}>
                        <Input
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="مثلاً صمدی"
                          autoComplete="family-name"
                          aria-invalid={!!fieldErrors.lastName}
                          className="h-11 rounded-xl ps-9 bg-background/40"
                        />
                      </Field>
                    </div>
                  )}

                  <Field label="ایمیل" icon={Mail} error={fieldErrors.email} delay={mode === "signup" ? 0.15 : 0.05}>
                    <Input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      aria-invalid={!!fieldErrors.email}
                      className="h-11 rounded-xl ps-9 text-start bg-background/40"
                    />
                  </Field>

                  {mode !== "recover" && (
                    <div className="flex flex-col gap-1.5">
                      <Field
                        label="رمز عبور"
                        icon={Lock}
                        error={fieldErrors.password}
                        delay={mode === "signup" ? 0.2 : 0.1}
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
                          className="h-11 rounded-xl ps-9 pe-10 text-start bg-background/40"
                        />
                      </Field>
                      {mode === "signup" && password.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="flex items-center gap-2"
                        >
                          <div className="flex-1 flex gap-1.5" role="presentation">
                            {[0, 1, 2, 3].map((i) => (
                              <motion.span
                                key={i}
                                layout
                                className={cn(
                                  "h-1.5 flex-1 rounded-full transition-colors",
                                  i < score ? STRENGTH_COLOR[score] : "bg-foreground/10"
                                )}
                              />
                            ))}
                          </div>
                          <span className="text-[10.5px] text-muted-foreground w-14 text-start">
                            {STRENGTH_LABEL[score]}
                          </span>
                        </motion.div>
                      )}
                    </div>
                  )}

                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={() => switchMode("recover")}
                      className="self-start text-[11.5px] text-brand-soft hover:text-foreground transition-colors"
                    >
                      رمز عبورت را فراموش کرده‌ای؟
                    </button>
                  )}

                  {mode === "recover" && recoverDone && (
                    <motion.p
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[12px] px-3 py-2.5 text-center"
                    >
                      ایمیل بازیابی ارسال شد؛ صندوق ورودی‌ات را بررسی کن.
                    </motion.p>
                  )}

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="mt-1 flex flex-col gap-3"
                  >
                    <Button
                      type="submit"
                      disabled={busy}
                      className="h-12 rounded-xl text-[14px] font-bold bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0 shadow-[0_10px_30px_-10px_rgba(139,92,246,0.8)] active:scale-[0.98] transition"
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
                          {mode === "recover" && <RotateCcw className="size-4" aria-hidden="true" />}
                          {mode === "signup" ? "ساخت حساب" : mode === "signin" ? "ورود به حساب" : "ارسال لینک بازیابی"}
                        </>
                      )}
                    </Button>

                    {(mode === "signin" || mode === "signup") && (
                      <>
                        <div className="flex items-center gap-3 text-[10.5px] text-muted-foreground" role="separator">
                          <span className="h-px flex-1 bg-foreground/10" />
                          یا
                          <span className="h-px flex-1 bg-foreground/10" />
                        </div>

                        <GoogleButton
                          disabled={googleEnabled === false}
                          hint={googleEnabled === false ? "هنوز فعال نشده" : undefined}
                          onClick={() => signInWithGoogle(next)}
                        />
                      </>
                    )}

                    {authAvailable === false && (
                      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[11px] leading-5 px-3 py-2 text-center">
                        سرویس احراز هویت در دسترس نیست؛ پروژهٔ Supabase ممکن است متوقف شده باشد.
                        بعد از فعال‌سازی دوباره، این فرم خودکار وصل می‌شود.
                      </p>
                    )}
                  </motion.div>

                  {(mode === "signin" || mode === "signup") && (
                    <p className="text-center text-[12px] text-muted-foreground mt-1">
                      {mode === "signin" ? "حساب نداری؟" : "قبلاً ثبت‌نام کرده‌ای؟"}{" "}
                      <button
                        type="button"
                        onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
                        className="font-bold text-brand-soft hover:text-foreground transition-colors"
                      >
                        {mode === "signin" ? "ثبت‌نام کن" : "وارد شو"}
                      </button>
                    </p>
                  )}
                </motion.form>
              )}
            </AnimatePresence>

            <div className="mt-6 pt-4 border-t border-white/6 flex items-center justify-center gap-1.5 text-[10.5px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-400/80" aria-hidden="true" />
              رمزها به‌صورت رمزنگاری‌شده روی Supabase Auth نگهداری می‌شوند
            </div>
          </motion.div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground">
            <Link href="/" className="hover:text-foreground transition-colors">
              ← بازگشت به صفحهٔ اصلی
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
 * اجزای فرم
 * --------------------------------------------------------------- */

function Field({
  label,
  icon: Icon,
  error,
  delay = 0,
  trailing,
  children,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  error?: string;
  delay?: number;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.label
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-1.5"
    >
      <span className="text-[12px] font-semibold text-foreground/80">{label}</span>
      <span className="relative block">
        <Icon className="absolute start-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" aria-hidden="true" />
        {children}
        {trailing}
      </span>
      <AnimatePresence>
        {error && (
          <motion.span
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-[10.5px] text-rose-400"
            role="alert"
          >
            {error}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.label>
  );
}

function GoogleButton({ disabled, hint, onClick }: { disabled?: boolean; hint?: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? hint : undefined}
      variant="outline"
      className="h-12 rounded-xl glass border-white/12 text-[13.5px] font-semibold hover:bg-foreground/6 hover:border-brand-500/40 disabled:opacity-45"
    >
      <GoogleIcon className="size-4" />
      ورود با گوگل
    </Button>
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

/* ---------------------------------------------------------------
 * پنل برند سمت دیگر فرم — فقط دسکتاپ
 * --------------------------------------------------------------- */

const BRAND_PHRASES = [
  "هر روز کد بنویس، هر روز ثبت کن ✍️",
  "از پرامپت اول تا پروژهٔ واقعی 🚀",
  "مسیر یادگیری، شفاف و قابل اندازه‌گیری 📈",
];

function AuthBrandPanel() {
  const typed = useTypewriter(BRAND_PHRASES, { typingSpeed: 55, deletingSpeed: 24, pauseTime: 2200 });

  const chips = [
    { icon: Calendar, label: "۷ روز در هفته، هفته‌به‌هفته تا هفتهٔ پنجم", delay: 0 },
    { icon: Braces, label: "نمونه‌کد و تمرین‌های واقعی", delay: 0.15 },
    { icon: Trophy, label: "۸ نشان افتخار قابل کسب", delay: 0.3 },
  ];

  return (
    <motion.aside
      initial={{ opacity: 0, x: -30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="hidden lg:flex flex-col gap-6"
      aria-hidden="true"
    >
      <div className="relative w-fit">
        <motion.span
          animate={{ scale: [1, 1.08, 1], opacity: [0.45, 0.75, 0.45] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -inset-4 rounded-[28px] bg-gradient-to-br from-[#8b5cf6]/30 to-[#22d3ee]/25 blur-xl"
        />
        <span className="relative size-16 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_16px_44px_-12px_rgba(139,92,246,0.9)]">
          <Code2 className="size-8" />
        </span>
      </div>

      <div>
        <h2 className="text-[26px] font-extrabold leading-10">
          مسیرِ کد؛
          <br />
          <span className="bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] bg-clip-text text-transparent">
            گزارش زندهٔ یادگیری برنامه‌نویسی
          </span>
        </h2>
        <p className="mt-3 min-h-[26px] text-[13.5px] text-muted-foreground">
          {typed}
          <motion.span
            animate={{ opacity: [1, 0] }}
            transition={{ duration: 0.7, repeat: Infinity }}
            className="inline-block w-[2px] h-4 bg-[#22d3ee] ms-1 align-middle"
          />
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {chips.map((chip) => (
          <motion.div
            key={chip.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 + chip.delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="glass rounded-2xl px-4 py-3 flex items-center gap-3 w-fit"
          >
            <span className="size-8 rounded-lg bg-brand-500/15 border border-brand-500/30 flex items-center justify-center text-brand-soft">
              <chip.icon className="size-4" />
            </span>
            <span className="text-[12.5px] font-medium text-foreground/85">{chip.label}</span>
          </motion.div>
        ))}
      </div>

      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="glass-strong rounded-2xl p-4 max-w-md border border-brand-500/20"
      >
        <div className="flex items-center gap-2 text-[11px] text-brand-soft font-bold mb-2">
          <Zap className="size-3.5" />
          چرا حساب بسازم؟
        </div>
        <p className="text-[12px] leading-6 text-muted-foreground">
          با حساب کاربری، ویرایش گزارش‌ها فقط توسط شما انجام می‌شود؛ همهٔ تغییرها روی دیتابیس
          واقعی ذخیره می‌شود و مالکیت سایت رسماً به نام شما ثبت خواهد شد.
        </p>
      </motion.div>
    </motion.aside>
  );
}
