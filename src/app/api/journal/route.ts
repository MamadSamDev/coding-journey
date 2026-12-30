import { NextResponse } from "next/server";
import { journalDb } from "@/lib/journal-db";
import {
  supabaseEnabled,
  fetchReportRows,
  fetchStageRows,
  fetchSetting,
  upsertReportRows,
  upsertStageRows,
  deleteReportIds,
  deleteStageIds,
  upsertSetting,
  logActivity,
  isTableMissing,
  isUnreachable,
  verifyAuthUser,
  toReportRow,
  toStageRow,
  type AuthUserInfo,
  type ReportRow,
  type StageRow,
} from "@/lib/supabase-server";
import type {
  ActivityStatus,
  ActivityType,
  CodeLang,
  Report,
  RoadmapStage,
} from "@/lib/types";

/**
 * ذخیره‌سازی مرکزی گزارش کار — حالا روی پایگاه دادهٔ واقعی Supabase.
 *
 * معماری (مثل یک نرم‌افزار واقعی):
 *   مرورگر ⇠⇢ /api/journal (لایهٔ API) ⇠⇢ Supabase Postgres (جداول واقعی)
 *
 *  GET  : وضعیت کامل را از جداول می‌خواند و همان JSON قبلی را می‌دهد.
 *  PUT  : وضعیت ارسالی را به upsert ردیف‌به‌ردیف ترجمه می‌کند؛ ردیف‌های
 *         حذف‌شده را پاک می‌کند، تاریخچه را ثبت می‌کند و در SQLite محلی
 *         هم نسخهٔ پشتیبان تازه می‌نویسد.
 *
 *  پشتیبان: اگر جداول Supabase هنوز ساخته نشده باشند (PGRST205) یا
 *  Supabase موقتاً در دسترس نباشد، همان دادهٔ SQLite محلی سرو می‌شود تا
 *  سایت هرگز قطع نشود.
 */

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const ANCHOR_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * ایمیل مالک سایت — تنها حسابی که اجازهٔ نوشتن (ویرایش) دارد.
 * بقیهٔ کاربرانِ واردشده فقط خواندن دارند. با متغیر محیطی هم قابل تغییر است.
 */
const OWNER_EMAIL = (process.env.JOURNAL_OWNER_EMAIL ?? "").trim().toLowerCase(); // ایمیل مالک را در .env تنظیم کنید (JOURNAL_OWNER_EMAIL)

function isOwnerAccount(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

/* ---------------------------------------------------------------
 * لایهٔ میراث SQLite (fallback + منبع مهاجرت)
 * --------------------------------------------------------------- */

interface LegacyBlob {
  reports: Report[];
  stages: RoadmapStage[];
  weekAnchor?: string;
}

function legacyRead(): LegacyBlob | null {
  try {
    const row = journalDb()
      .prepare(`SELECT "reports", "stages", "weekAnchor" FROM "JournalData" WHERE "id" = ?`)
      .get(1) as { reports: string; stages: string; weekAnchor: string | null } | undefined;
    if (!row) return null;
    return {
      reports: safeArray(row.reports) as Report[],
      stages: safeArray(row.stages) as RoadmapStage[],
      weekAnchor: row.weekAnchor && ANCHOR_RE.test(row.weekAnchor) ? row.weekAnchor : undefined,
    };
  } catch {
    return null;
  }
}

function legacyWrite(reports: unknown[], stages: unknown[], weekAnchor: string | null): void {
  const now = Date.now();
  journalDb()
    .prepare(
      `INSERT INTO "JournalData" ("id", "reports", "stages", "weekAnchor", "updatedAt", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT("id") DO UPDATE SET
         "reports" = excluded."reports",
         "stages" = excluded."stages",
         "weekAnchor" = excluded."weekAnchor",
         "updatedAt" = excluded."updatedAt"`
    )
    .run(1, JSON.stringify(reports), JSON.stringify(stages), weekAnchor, now, now);
}

function safeArray(raw: string): unknown[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/* ---------------------------------------------------------------
 * نگاشت ردیف Supabase → مدل برنامه
 * --------------------------------------------------------------- */

function rowToReport(row: ReportRow): Report {
  return {
    id: row.id,
    title: row.title,
    topic: row.topic,
    type: row.type as ActivityType,
    date: row.report_date,
    description: row.description,
    code: row.code ?? undefined,
    codeLang: (row.code_lang ?? undefined) as CodeLang | undefined,
    progress: row.progress,
    status: row.status as ActivityStatus,
    week: row.week,
    day: row.day ?? undefined,
    sample: row.is_sample ? true : undefined,
    createdAt: Date.parse(row.created_at) || Date.now(),
  };
}

function rowToStage(row: StageRow): RoadmapStage {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    points: Array.isArray(row.points) ? row.points : [],
    status: row.status as ActivityStatus,
    sample: row.is_sample ? true : undefined,
  };
}

/* ---------------------------------------------------------------
 * ابزارهای احراز هویت و مالکیت
 * --------------------------------------------------------------- */

function bearerOf(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(header);
  return m ? m[1].trim() : null;
}

interface OwnerSetting {
  userId: string;
  email: string;
  name: string;
}

function asOwnerSetting(raw: unknown): OwnerSetting | null {
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    if (typeof o.userId === "string" && o.userId) {
      return {
        userId: o.userId,
        email: typeof o.email === "string" ? o.email : "",
        name: typeof o.name === "string" ? o.name : "کاربر",
      };
    }
  }
  return null;
}

/* ---------------------------------------------------------------
 * GET — خواندن وضعیت کامل (+ وضعیت مالکیت و نقش بیننده)
 * --------------------------------------------------------------- */

export async function GET(request: Request) {
  if (!supabaseEnabled) return sqliteGet();

  try {
    let reportRows = await fetchReportRows();
    let stageRows = await fetchStageRows();

    /* مهاجرت یک‌باره: بار اول که جداول آماده دیده می‌شوند و خالی‌اند،
       دادهٔ کامل (۲۱ گزارش + ۱۰ ایستگاه) از SQLite به Supabase منتقل می‌شود */
    if (reportRows.length === 0 && stageRows.length === 0) {
      const migratedAt = await fetchSetting("legacy_migrated_at");
      if (migratedAt == null) {
        const legacy = legacyRead();
        if (legacy && (legacy.reports.length > 0 || legacy.stages.length > 0)) {
          const nowIso = new Date().toISOString();
          await upsertReportRows(legacy.reports.map((r) => toReportRow(r, nowIso)));
          await upsertStageRows(
            legacy.stages.map((s, i) => toStageRow(s, i + 1, nowIso))
          );
          if (legacy.weekAnchor && ANCHOR_RE.test(legacy.weekAnchor)) {
            await upsertSetting("week_anchor", legacy.weekAnchor);
          }
          await logActivity("migrate", {
            reports: legacy.reports.length,
            stages: legacy.stages.length,
            source: "sqlite",
          });
        }
        await upsertSetting("legacy_migrated_at", new Date().toISOString());
        reportRows = await fetchReportRows();
        stageRows = await fetchStageRows();
      }
    }

    const anchor = await fetchSetting("week_anchor");
    const storedOwner = asOwnerSetting(await fetchSetting("owner_user"));
    /* مالک معتبر فقط تنظیمی است که ایمیلش همان ایمیلِ رسمی مالک باشد */
    const owner = storedOwner && isOwnerAccount(storedOwner.email) ? storedOwner : null;

    /* نقش بیننده — فقط وقتی توکن فرستاده شده باشد */
    const bearer = bearerOf(request);
    let viewer: "owner" | "guest" | "anon" = "anon";
    if (bearer) {
      const v = await verifyAuthUser(bearer);
      if (v.ok) {
        viewer = isOwnerAccount(v.user.email) || (owner && owner.userId === v.user.id) ? "owner" : "guest";
      }
    }

    return NextResponse.json(
      {
        reports: reportRows.map(rowToReport),
        stages: stageRows.map(rowToStage),
        weekAnchor: typeof anchor === "string" ? anchor : undefined,
        updatedAt: Date.now(),
        authEnforced: true,
        owner: owner,
        viewer,
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    if (!isTableMissing(error) && !isUnreachable(error)) {
      console.error("[api/journal] supabase GET failed:", error);
    }
    /* جداول هنوز ساخته نشده یا خطای موقت → دادهٔ محلی سرو می‌شود */
    return sqliteGet();
  }
}

function sqliteGet() {
  const legacy = legacyRead();
  if (!legacy) {
    return NextResponse.json({ empty: true, authEnforced: false, owner: null }, { headers: NO_STORE });
  }
  return NextResponse.json(
    {
      reports: legacy.reports,
      stages: legacy.stages,
      weekAnchor: legacy.weekAnchor,
      updatedAt: Date.now(),
      authEnforced: false,
      owner: null,
      viewer: "anon",
    },
    { headers: NO_STORE }
  );
}

/* ---------------------------------------------------------------
 * PUT — ذخیرهٔ وضعیت کامل (ترجمه به عملیات ردیفی روی جداول)
 * --------------------------------------------------------------- */

export async function PUT(request: Request) {
  let body: { reports?: unknown; stages?: unknown; weekAnchor?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "bad payload" }, { status: 400 });
  }

  const reports = Array.isArray(body?.reports) ? body.reports : null;
  const stages = Array.isArray(body?.stages) ? body.stages : null;
  if (!reports || !stages) {
    return NextResponse.json({ error: "bad payload" }, { status: 400 });
  }
  const weekAnchor =
    typeof body?.weekAnchor === "string" && ANCHOR_RE.test(body.weekAnchor) ? body.weekAnchor : null;

  if (!supabaseEnabled) return sqlitePut(reports, stages, weekAnchor);

  /* -------------------------------------------------------------
   * احراز هویت:
   *  - پروژهٔ Supabase در دسترس نباشد → حالت قدیمی (ذخیره در SQLite)
   *    تا سایت هرگز به‌خاطر توقف دیتابیس بی‌دفاع نشود.
   *  - در دسترس باشد → نوشتن فقط با توکن معتبر؛ و مالکیت:
   *      · اگر هنوز مالکی نبوده، اولین کاربرِ واردشده مالک می‌شود
   *      · بعد از آن فقط خود مالک حق نوشتن دارد
   * ------------------------------------------------------------- */
  let authUser: AuthUserInfo | null = null;
  let supabaseDown = false;

  const bearer = bearerOf(request);
  if (bearer) {
    const v = await verifyAuthUser(bearer);
    if (v.ok) authUser = v.user;
    else if (v.reason === "unreachable") supabaseDown = true;
    else {
      await logActivity("auth_rejected", { reason: "invalid_token" });
      return NextResponse.json(
        { error: "auth_invalid", message: "نشست شما منقضی شده است؛ دوباره وارد شوید." },
        { status: 401 }
      );
    }
  }

  let owner: OwnerSetting | null = null;
  try {
    owner = asOwnerSetting(await fetchSetting("owner_user"));
  } catch (error) {
    if (isUnreachable(error)) supabaseDown = true;
  }

  if (supabaseDown) {
    /* پروژهٔ Supabase در دسترس نیست → همان رفتار قبلی (پشتیبان محلی) */
    return sqlitePut(reports, stages, weekAnchor);
  }

  if (!authUser) {
    await logActivity("auth_rejected", { reason: "no_token" });
    return NextResponse.json(
      {
        error: "auth_required",
        message: "برای ذخیرهٔ تغییرات روی سرور، ابتدا وارد حساب شوید.",
      },
      { status: 401 }
    );
  }

  /* نوشتن فقط از حساب مالک سایت (ایمیل مشخص) پذیرفته می‌شود؛
     بقیهٔ کاربرانِ واردشده فقط خواندن دارند. */
  if (!isOwnerAccount(authUser.email)) {
    await logActivity("write_denied", { userId: authUser.id, email: authUser.email });
    return NextResponse.json(
      { error: "forbidden", message: "ویرایش سایت فقط توسط مالک امکان‌پذیر است." },
      { status: 403 }
    );
  }

  try {
    const nowIso = new Date().toISOString();

    /* اگر تنظیم مالک موجود نبود یا ایمیلش با مالکِ رسمی فرق داشت،
       همین کاربر (مالکِ رسمی) مالکیت را ثبت/به‌روز می‌کند */
    if (!owner || owner.email.trim().toLowerCase() !== OWNER_EMAIL) {
      const claim = {
        userId: authUser.id,
        email: authUser.email,
        name: authUser.name,
        claimedAt: nowIso,
      };
      await upsertSetting("owner_user", claim, bearer);
      await logActivity("owner_claim", {
        userId: authUser.id,
        email: authUser.email,
        name: authUser.name,
      }, bearer);
      owner = claim;
    }

    /* ردیف‌های موجود برای محاسبهٔ حذف‌ها */
    const existingReports = await fetchReportRows();
    const existingStages = await fetchStageRows();

    const reportRows = reports.map((r) =>
      toReportRow(r as Parameters<typeof toReportRow>[0], nowIso)
    );
    const stageRows = stages.map((s, i) =>
      toStageRow(s as Parameters<typeof toStageRow>[0], i + 1, nowIso)
    );

    await upsertReportRows(reportRows, bearer);
    await upsertStageRows(stageRows, bearer);

    const keepReportIds = new Set(reportRows.map((r) => r.id));
    const removedReports = existingReports
      .map((r) => r.id)
      .filter((id) => !keepReportIds.has(id));
    await deleteReportIds(removedReports, bearer);

    const keepStageIds = new Set(stageRows.map((s) => s.id));
    const removedStages = existingStages
      .map((s) => s.id)
      .filter((id) => !keepStageIds.has(id));
    await deleteStageIds(removedStages, bearer);

    if (weekAnchor) await upsertSetting("week_anchor", weekAnchor, bearer);

    await logActivity("sync", {
      by: authUser.email,
      reports: { upserted: reportRows.length, deleted: removedReports.length },
      stages: { upserted: stageRows.length, deleted: removedStages.length },
    }, bearer);

    /* نسخهٔ پشتیبان تازه در SQLite محلی هم نوشته می‌شود */
    try {
      legacyWrite(reports, stages, weekAnchor);
    } catch (error) {
      console.error("[api/journal] legacy mirror failed:", error);
    }

    return NextResponse.json({ ok: true, updatedAt: Date.now(), owner: owner });
  } catch (error) {
    if (isTableMissing(error)) {
      /* جداول هنوز ساخته نشده‌اند → فعلاً SQLite */
      return sqlitePut(reports, stages, weekAnchor);
    }
    if (isUnreachable(error)) {
      /* پروژه در میانهٔ کار از دسترس خارج شد → پشتیبان محلی */
      console.warn("[api/journal] supabase unreachable mid-PUT → sqlite fallback");
      return sqlitePut(reports, stages, weekAnchor);
    }
    console.error("[api/journal] supabase PUT failed:", error);
    return NextResponse.json({ error: "save failed" }, { status: 500 });
  }
}

function sqlitePut(reports: unknown[], stages: unknown[], weekAnchor: string | null) {
  try {
    legacyWrite(reports, stages, weekAnchor);
    return NextResponse.json({ ok: true, updatedAt: Date.now() });
  } catch (error) {
    console.error("[api/journal] PUT failed:", error);
    return NextResponse.json({ error: "save failed" }, { status: 500 });
  }
}
