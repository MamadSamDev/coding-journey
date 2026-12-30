import { NextResponse } from "next/server";
import {
  supabaseEnabled,
  verifyAuthUser,
  fetchUserReportRows,
  insertUserReportRow,
  deleteUserReportRow,
  isUnreachable,
  logActivity,
  type UserReportRow,
} from "@/lib/supabase-server";

/**
 * گزارش‌های کاربر («ساخت گزارش کار من») — کاملاً مستقل از گزارش‌های اصلی سایت.
 *
 *   GET    : فهرست گزارش‌های کاربر واردشده (فقط ردیف‌های خودش)
 *   POST   : ثبت گزارش جدید برای همان کاربر
 *   DELETE : حذف یکی از گزارش‌های خودش (?id=…)
 *
 * هر کاربرِ ثبت‌نام‌شده (با ایمیل و رمز) گزارش‌های *خودش* را می‌سازد — این
 * جدول ربطی به محتوای اصلی سایت (گزارش‌های مسیر یادگیری، که نوشتنش فقط با
 * مالک است) ندارد. سیاست‌های RLS جدول user_reports هم فقط ردیف‌های همان
 * کاربر را در دسترس می‌گذارند (خط دفاع دوم دیتابیس).
 */

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function bearerOf(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header);
  return m ? m[1].trim() : null;
}

/** مدل سمت مرورگر */
export interface MyReportClient {
  id: string;
  date: string;
  title: string;
  hours: number | null;
  content: string;
  createdAt: number;
}

function rowToClient(row: UserReportRow): MyReportClient {
  return {
    id: row.id,
    date: row.report_date,
    title: row.title,
    hours: row.hours ?? null,
    content: row.content,
    createdAt: Date.parse(row.created_at) || 0,
  };
}

const AUTH_EXPIRED = {
  error: "auth_invalid",
  message: "نشست شما منقضی شده است؛ دوباره وارد شوید.",
};
const AUTH_REQUIRED = {
  error: "auth_required",
  message: "برای ثبت و دیدن گزارش‌های خود، اول وارد حساب شوید.",
};
const UNAVAILABLE = {
  error: "unavailable",
  message: "سرویس ذخیره‌سازی موقتاً در دسترس نیست؛ کمی بعد دوباره تلاش کنید.",
};

/* ---------------------------------------------------------------
 * GET — فهرست گزارش‌های کاربر
 * --------------------------------------------------------------- */

export async function GET(request: Request) {
  if (!supabaseEnabled) {
    return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
  }

  const bearer = bearerOf(request);
  if (!bearer) {
    return NextResponse.json(AUTH_REQUIRED, { status: 401, headers: NO_STORE });
  }
  const v = await verifyAuthUser(bearer);
  if (!v.ok) {
    if (v.reason === "unreachable") {
      return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
    }
    return NextResponse.json(AUTH_EXPIRED, { status: 401, headers: NO_STORE });
  }

  try {
    const rows = await fetchUserReportRows(v.user.id, bearer);
    return NextResponse.json(
      { ok: true, reports: rows.map(rowToClient) },
      { headers: NO_STORE }
    );
  } catch (error) {
    if (isUnreachable(error)) {
      return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
    }
    console.error("[api/my-reports] GET failed:", error);
    return NextResponse.json(
      { error: "read failed", message: "خواندن گزارش‌ها انجام نشد." },
      { status: 500, headers: NO_STORE }
    );
  }
}

/* ---------------------------------------------------------------
 * POST — ثبت گزارش جدید (متعلق به همان کاربر)
 * --------------------------------------------------------------- */

export async function POST(request: Request) {
  if (!supabaseEnabled) {
    return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
  }

  let body: { date?: unknown; title?: unknown; hours?: unknown; content?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "bad payload", message: "دادهٔ ارسالی نامعتبر است." },
      { status: 400, headers: NO_STORE }
    );
  }

  const bearer = bearerOf(request);
  if (!bearer) {
    return NextResponse.json(AUTH_REQUIRED, { status: 401, headers: NO_STORE });
  }
  const v = await verifyAuthUser(bearer);
  if (!v.ok) {
    if (v.reason === "unreachable") {
      return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
    }
    return NextResponse.json(AUTH_EXPIRED, { status: 401, headers: NO_STORE });
  }

  /* اعتبارسنجی ورودی */
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const date =
    typeof body.date === "string" && DATE_RE.test(body.date)
      ? body.date
      : new Date().toISOString().slice(0, 10);

  if (!title || title.length > 120) {
    return NextResponse.json(
      { error: "bad title", message: "عنوان گزارش را بنویس (حداکثر ۱۲۰ کاراکتر)." },
      { status: 400, headers: NO_STORE }
    );
  }
  if (!content || content.length > 6000) {
    return NextResponse.json(
      { error: "bad content", message: "متن گزارش لازم است (حداکثر ۶۰۰۰ کاراکتر)." },
      { status: 400, headers: NO_STORE }
    );
  }

  let hours: number | null = null;
  if (body.hours !== null && body.hours !== undefined && body.hours !== "") {
    const n = typeof body.hours === "number" ? body.hours : Number(body.hours);
    if (!Number.isFinite(n) || n < 0 || n > 24) {
      return NextResponse.json(
        { error: "bad hours", message: "مدت مطالعه باید عددی بین ۰ تا ۲۴ باشد." },
        { status: 400, headers: NO_STORE }
      );
    }
    hours = Math.round(n * 10) / 10;
  }

  try {
    const row = await insertUserReportRow(
      {
        user_id: v.user.id,
        email: v.user.email,
        report_date: date,
        title,
        hours,
        content,
      },
      bearer
    );
    if (!row) {
      return NextResponse.json(
        { error: "save failed", message: "ذخیرهٔ گزارش انجام نشد؛ دوباره تلاش کنید." },
        { status: 500, headers: NO_STORE }
      );
    }
    await logActivity("user_report_created", { userId: v.user.id, email: v.user.email }, bearer);
    return NextResponse.json({ ok: true, report: rowToClient(row) }, { headers: NO_STORE });
  } catch (error) {
    if (isUnreachable(error)) {
      return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
    }
    console.error("[api/my-reports] POST failed:", error);
    return NextResponse.json(
      { error: "save failed", message: "ذخیرهٔ گزارش انجام نشد؛ دوباره تلاش کنید." },
      { status: 500, headers: NO_STORE }
    );
  }
}

/* ---------------------------------------------------------------
 * DELETE — حذف یکی از گزارش‌های خود کاربر
 * --------------------------------------------------------------- */

export async function DELETE(request: Request) {
  if (!supabaseEnabled) {
    return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
  }

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID_RE.test(id)) {
    return NextResponse.json(
      { error: "bad id", message: "شناسهٔ گزارش نامعتبر است." },
      { status: 400, headers: NO_STORE }
    );
  }

  const bearer = bearerOf(request);
  if (!bearer) {
    return NextResponse.json(AUTH_REQUIRED, { status: 401, headers: NO_STORE });
  }
  const v = await verifyAuthUser(bearer);
  if (!v.ok) {
    if (v.reason === "unreachable") {
      return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
    }
    return NextResponse.json(AUTH_EXPIRED, { status: 401, headers: NO_STORE });
  }

  try {
    /* فیلتر user_id در خود کوئری هم هست؛ حتی بدون RLS ردیف دیگری حذف نمی‌شود */
    await deleteUserReportRow(id, v.user.id, bearer);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    if (isUnreachable(error)) {
      return NextResponse.json(UNAVAILABLE, { status: 503, headers: NO_STORE });
    }
    console.error("[api/my-reports] DELETE failed:", error);
    return NextResponse.json(
      { error: "delete failed", message: "حذف گزارش انجام نشد." },
      { status: 500, headers: NO_STORE }
    );
  }
}
