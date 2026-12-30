import { NextResponse } from "next/server";
import { createConfirmedUser, dbAuthEnabled, DbError } from "@/lib/supabase-db";

/**
 * POST /api/auth/signup — ثبت‌نام بدون ایمیلِ تأیید و بدون سقف ارسال ایمیل.
 *
 * جریان:
 *   ۱) اعتبارسنجی ورودی‌ها (نام، نام خانوادگی، ایمیل، رمز)
 *   ۲) محدودیت نرخ سبک در حافظهٔ سرور (ضد سوءاستفاده)
 *   ۳) ساخت کاربر تأییدشده در auth.users سوپابیس (از مسیر Pooler)
 *   ۴) پاسخ ok → کلاینت بلافاصله با «ورود با رمز» نشست می‌گیرد
 *
 * اگر پایگاه داده در دسترس نباشد با «unavailable» پاسخ می‌دهیم تا کلاینت به
 * مسیر قدیمی GoTrue بر گردد؛ سایت هرگز بی‌دفاع نمی‌ماند.
 */

export const dynamic = "force-dynamic";

/* محدودیت نرخ در حافظه — ۶ ثبت‌نام در ۱۵ دقیقه برای هر IP */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 6;
const buckets = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const b = buckets.get(ip);
  if (!b || b.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    /* پاکسازی دوره‌ای نقشه */
    if (buckets.size > 500) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return false;
  }
  b.count += 1;
  return b.count > MAX_PER_WINDOW;
}

function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for") ?? "";
  return fwd.split(",")[0]?.trim() || "local";
}

export async function POST(request: Request) {
  if (!dbAuthEnabled) {
    return NextResponse.json(
      { ok: false, unavailable: true, message: "ثبت‌نام سمت سرور تنظیم نشده است." },
      { status: 503 }
    );
  }

  if (rateLimited(clientIp(request))) {
    return NextResponse.json(
      { ok: false, message: "تعداد درخواست‌ها زیاد است؛ چند دقیقه بعد دوباره امتحان کنید." },
      { status: 429 }
    );
  }

  let body: { firstName?: unknown; lastName?: unknown; email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "درخواست نامعتبر است." }, { status: 400 });
  }

  const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (firstName.length < 2 || lastName.length < 2) {
    return NextResponse.json(
      { ok: false, message: "نام و نام خانوادگی را کامل بنویسید (حداقل ۲ حرف)." },
      { status: 400 }
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) {
    return NextResponse.json({ ok: false, message: "ایمیل معتبر نیست." }, { status: 400 });
  }
  if (password.length < 8 || password.length > 72) {
    return NextResponse.json(
      { ok: false, message: "رمز عبور باید بین ۸ تا ۷۲ کاراکتر باشد." },
      { status: 400 }
    );
  }

  try {
    const result = await createConfirmedUser({ firstName, lastName, email, password });

    if (result === "exists_confirmed") {
      return NextResponse.json(
        {
          ok: false,
          code: "already_registered",
          message: "این ایمیل قبلاً ثبت شده است؛ به تب «ورود» بروید و با رمزتان وارد شوید.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true, status: result });
  } catch (error) {
    const unreachable = error instanceof DbError && error.code === "unreachable";
    if (!unreachable) console.error("[api/auth/signup] failed:", error);
    return NextResponse.json(
      {
        ok: false,
        unavailable: unreachable,
        message: unreachable
          ? "پایگاه داده در دسترس نیست؛ لحظه‌ای بعد دوباره امتحان کنید."
          : "ثبت‌نام انجام نشد؛ دوباره امتحان کنید.",
      },
      { status: unreachable ? 503 : 500 }
    );
  }
}
