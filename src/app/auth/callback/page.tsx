"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Code2 } from "lucide-react";
import { saveOAuthSession, useAuthStore } from "@/lib/auth-client";

/**
 * بازگشت از Supabase OAuth (گوگل):
 *  - implicit flow: توکن‌ها در #fragment قرار می‌گیرند
 *  - خطا: #error_description
 */

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<State icon="spinner" title="در حال بازگشت…" description="" />}>
      <CallbackInner />
    </Suspense>
  );
}

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const setSyncBlocked = useAuthStore((s) => s.setSyncBlocked);
  const [outcome, setOutcome] = useState<{
    kind: "ok" | "error" | "empty";
    title: string;
    description: string;
  } | null>(null);

  useEffect(() => {
    const next = params.get("next") || "/";
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const error = hash.get("error_description") || hash.get("error");

    if (error) {
      setOutcome({
        kind: "error",
        title: "ورود با گوگل انجام نشد",
        description: decodeURIComponent(error),
      });
      return;
    }

    const accessToken = hash.get("access_token");
    const refreshToken = hash.get("refresh_token");
    const expiresIn = Number(hash.get("expires_in") || "3600");

    if (accessToken && refreshToken) {
      /* توکن کاربر — /auth/v1/user را خود سرور با همان توکن صدا می‌زند؛
         برای نمایش نام همین‌جا از اطلاعات fragment استفاده می‌کنیم */
      void (async () => {
        try {
          const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
          const key = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "";
          const res = await fetch(`${base}/auth/v1/user`, {
            headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
            cache: "no-store",
          });
          if (res.ok) {
            const user = (await res.json()) as {
              id: string;
              email?: string;
              user_metadata?: Record<string, unknown>;
            };
            const saved = saveOAuthSession({
              access_token: accessToken,
              refresh_token: refreshToken,
              expires_in: expiresIn,
              user,
            });
            if (saved) {
              setSyncBlocked(null);
              setOutcome({
                kind: "ok",
                title: `خوش آمدی ${saved.firstName || saved.fullName}!`,
                description: "ورود با گوگل با موفقیت انجام شد.",
              });
              setTimeout(() => router.replace(next), 1400);
              return;
            }
          }
          setOutcome({
            kind: "error",
            title: "دریافت اطلاعات حساب ناموفق بود",
            description: "چند لحظه بعد دوباره تلاش کن.",
          });
        } catch {
          setOutcome({
            kind: "error",
            title: "اتصال به سرویس احراز هویت برقرار نشد",
            description: "پروژهٔ Supabase در دسترس نیست.",
          });
        }
      })();
      return;
    }

    setOutcome({
      kind: "empty",
      title: "چیزی برای ادامه پیدا نشد",
      description: "ممکن است لینک بازگشت ناقص باشد؛ از صفحهٔ ورود دوباره شروع کن.",
    });
  }, [params, router, setSyncBlocked]);

  if (!outcome || outcome.kind === "ok") {
    return <State icon="spinner" title={outcome?.title ?? "در حال بازگشت…"} description={outcome?.description ?? ""} />;
  }
  return (
    <State
      icon={outcome.kind === "error" ? "error" : "info"}
      title={outcome.title}
      description={outcome.description}
    />
  );
}

function State({
  icon,
  title,
  description,
}: {
  icon: "spinner" | "ok" | "error" | "info";
  title: string;
  description: string;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute -top-32 -start-32 size-[420px] rounded-full bg-[#8b5cf6]/14 blur-[110px]" />
        <div className="absolute bottom-0 -end-24 size-[380px] rounded-full bg-[#22d3ee]/12 blur-[110px]" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="glass-strong rounded-3xl px-8 py-10 w-full max-w-md flex flex-col items-center text-center gap-4"
      >
        {icon === "spinner" && (
          <span className="size-14 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_10px_30px_-8px_rgba(139,92,246,0.8)]">
            <Code2 className="size-7" aria-hidden="true" />
          </span>
        )}
        {icon === "ok" && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 14 }}
            className="size-16 rounded-full bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-300"
          >
            <CheckCircle2 className="size-8" aria-hidden="true" />
          </motion.span>
        )}
        {icon === "error" && (
          <span className="size-16 rounded-full bg-rose-500/12 border border-rose-500/30 flex items-center justify-center text-rose-300">
            <AlertTriangle className="size-8" aria-hidden="true" />
          </span>
        )}

        <h1 className="text-lg font-extrabold">{title}</h1>
        {description && <p className="text-[12.5px] leading-6 text-muted-foreground">{description}</p>}

        {icon === "spinner" && (
          <span className="size-7 rounded-full border-2 border-white/10 border-t-[#22d3ee] animate-spin" aria-hidden="true" />
        )}
        {icon !== "ok" && (
          <Link
            href="/auth"
            className="mt-2 text-[12.5px] font-bold text-brand-soft hover:text-foreground transition-colors"
          >
            بازگشت به صفحهٔ ورود ←
          </Link>
        )}
      </motion.div>
    </div>
  );
}
