import { NextResponse } from "next/server";
import { supabaseEnabled, insertSuggestion, isUnreachable } from "@/lib/supabase-server";

/**
 * ثبت پیشنهادات کاربران (پنل فوتر) — بدون نیاز به حساب کاربری.
 *
 *   POST : ثبت یک پیشنهاد (نام و راه ارتباطی اختیاری، متن الزامی)
 *
 * هیچ GET وجود ندارد — پیشنهادها عمومی نیستند و فقط با اتصال مستقیم
 * مالک (postgres) از دیتابیس خوانده می‌شوند. جدول suggestions هم در
 * سمت دیتابیس فقط INSERT عمومی دارد (خط دفاع دوم).
 */

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

const NAME_MAX = 80;
const CONTACT_MAX = 120;
const MESSAGE_MIN = 3;
const MESSAGE_MAX = 2000;

/* محدودسازی نرخ ساده در حافظهٔ پروسه — ضد اسپم سبک (۵ درخواست در ۱۵ دقیقه از هر IP) */
const hits = new Map<string, number[]>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_MAX) {
    hits.set(ip, arr);
    return true;
  }
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear(); /* جلوگیری از رشد بی‌کران حافظه */
  return false;
}

function ipOf(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for") ?? "";
  const first = fwd.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(request: Request) {
  if (!supabaseEnabled) {
    return NextResponse.json(
      {
        error: "unavailable",
        message: "ثبت پیشنهاد موقتاً در دسترس نیست؛ کمی بعد دوباره تلاش کن.",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  if (isRateLimited(ipOf(request))) {
    return NextResponse.json(
      {
        error: "rate_limited",
        message: "چند پیشنهاد پشت‌سرهم فرستادی؛ کمی بعد دوباره تلاش کن.",
      },
      { status: 429, headers: NO_STORE }
    );
  }

  let body: { name?: unknown; contact?: unknown; message?: unknown; website?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "bad payload", message: "دادهٔ ارسالی نامعتبر است." },
      { status: 400, headers: NO_STORE }
    );
  }

  /* honeypot — فیلد مخفی باید خالی باشد؛ پر بودنش یعنی ربات */
  if (typeof body.website === "string" && body.website.trim() !== "") {
    /* پاسخ موفقِ قلابی تا ربات متوجه تله نشود */
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }

  /* اعتبارسنجی ورودی */
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, NAME_MAX) : "";
  const contact =
    typeof body.contact === "string" ? body.contact.trim().slice(0, CONTACT_MAX) : "";

  if (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX) {
    return NextResponse.json(
      {
        error: "bad message",
        message: `متن پیشنهاد لازم است (حداکثر ${MESSAGE_MAX} کاراکتر).`,
      },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    await insertSuggestion({ name, contact, message });
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    if (isUnreachable(error)) {
      return NextResponse.json(
        {
          error: "unavailable",
          message: "سرویس موقتاً در دسترس نیست؛ کمی بعد دوباره تلاش کن.",
        },
        { status: 503, headers: NO_STORE }
      );
    }
    console.error("[api/suggestions] POST failed:", error);
    return NextResponse.json(
      { error: "save failed", message: "ثبت پیشنهاد انجام نشد؛ دوباره تلاش کن." },
      { status: 500, headers: NO_STORE }
    );
  }
}
