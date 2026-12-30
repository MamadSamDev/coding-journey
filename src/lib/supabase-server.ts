/**
 * لایهٔ دسترسی به Supabase (PostgREST) — فقط سمت سرور.
 *
 * نیازی به کتابخانهٔ bومی ندارد؛ مستقیم REST صدا زده می‌شود:
 *   GET  /rest/v1/<table>?select=...
 *   POST /rest/v1/<table>            (با Prefer: resolution=merge-duplicates → upsert)
 *   DELETE /rest/v1/<table>?id=in.(...)
 *
 * کلید publishable فقط در سمت سرور استفاده می‌شود (هرگز به مرورگر فرستاده نمی‌شود).
 */

const SUPABASE_URL = (process.env.SUPABASE_URL ?? "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_KEY ?? "";

/** آیا تنظیمات Supabase موجود است؟ */
export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** خطای معنادار پاسخ Supabase */
export class SupabaseError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "SupabaseError";
    this.status = status;
    this.code = code;
  }
}

/** جدول هنوز ساخته نشده (کد PGRST205) */
export function isTableMissing(error: unknown): boolean {
  return error instanceof SupabaseError && error.code === "PGRST205";
}

/**
 * درخواست REST به PostgREST.
 *
 *  - بدون توکن: با کلید publishable اجرا می‌شود (نقش anon) — برای خواندن عمومی.
 *  - با توکن کاربر: همان JWT کاربر به‌عنوان Authorization ارسال می‌شود تا
 *    PostgREST درخواست را با نقش authenticated و هویت واقعی او (auth.uid)
 *    اجرا کند — این یعنی سیاست‌های RLS «مالک» دقیقاً برای خود کاربر اعمال
 *    می‌شوند و دفاع دوم دیتابیس واقعاً معنا پیدا می‌کند.
 */
async function supa(path: string, init?: RequestInit, userToken?: string | null): Promise<unknown> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${userToken ?? SUPABASE_KEY}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let code = "";
    let message = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { code?: string; message?: string };
      code = body.code ?? "";
      message = body.message ?? message;
    } catch {
      /* پاسخ متنی */
    }
    throw new SupabaseError(message, res.status, code);
  }

  /* 204 No Content (مثلاً DELETE موفق) */
  if (res.status === 204) return null;

  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------
 * احراز هویت (GoTrue) — فقط برای تأیید توکن کاربر در سمت سرور
 * --------------------------------------------------------------- */

export interface AuthUserInfo {
  id: string;
  email: string;
  name: string;
}

export type AuthVerifyResult =
  | { ok: true; user: AuthUserInfo }
  | { ok: false; reason: "invalid" | "unreachable" };

/**
 * توکن کاربر را با GoTrue خود Supabase تأیید می‌کند.
 * «unreachable» یعنی خود پروژه در دسترس نیست (مثلاً توقف‌شده)؛
 * «invalid» یعنی پروژه در دسترس است ولی توکن باطل است.
 */
export async function verifyAuthUser(jwt: string): Promise<AuthVerifyResult> {
  if (!SUPABASE_URL || !SUPABASE_KEY || !jwt) {
    return { ok: false, reason: "unreachable" };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${jwt}` },
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, reason: res.status >= 500 || res.status === 540 || res.status === 542 ? "unreachable" : "invalid" };
    const user = (await res.json()) as {
      id?: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    };
    if (!user?.id) return { ok: false, reason: "invalid" };
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const first = typeof meta.first_name === "string" ? meta.first_name.trim() : "";
    const last = typeof meta.last_name === "string" ? meta.last_name.trim() : "";
    const email = user.email ?? "";
    return {
      ok: true,
      user: {
        id: user.id,
        email,
        name: [first, last].filter(Boolean).join(" ") || email.split("@")[0] || "کاربر",
      },
    };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

/** خطای شبکه/دسترس‌ناپذیری Supabase (نه خطای منطقی) — برای fallback امن */
export function isUnreachable(error: unknown): boolean {
  if (!(error instanceof SupabaseError)) return true; /* خطای fetch = شبکه */
  return error.status >= 500 || error.status === 540 || error.status === 542;
}

/* ---------------------------------------------------------------
 * نگاشت ردیف دیتابیس ↔ مدل برنامه
 * --------------------------------------------------------------- */

export interface ReportRow {
  id: string;
  week: number;
  day: number | null;
  report_date: string;
  title: string;
  topic: string;
  type: string;
  status: string;
  code_lang: string | null;
  progress: number;
  description: string;
  code: string | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface StageRow {
  id: string;
  position: number;
  title: string;
  description: string;
  points: string[];
  status: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

function iso(epochMillis: number): string {
  return new Date(epochMillis).toISOString();
}

/** شناسه‌های امن برای in.(...) — فقط کاراکترهای بی‌خطر نگه می‌داریم */
function idList(ids: string[]): string {
  return ids
    .map((id) => `"${id.replace(/[^a-zA-Z0-9._:@-]/g, "")}"`)
    .join(",");
}

/* ---------------------------------------------------------------
 * خواندن
 * --------------------------------------------------------------- */

export async function fetchReportRows(): Promise<ReportRow[]> {
  const rows = (await supa(
    "/journal_reports?select=*&order=week.asc,day.asc,created_at.asc"
  )) as ReportRow[] | null;
  return rows ?? [];
}

export async function fetchStageRows(): Promise<StageRow[]> {
  const rows = (await supa("/roadmap_stages?select=*&order=position.asc")) as StageRow[] | null;
  return rows ?? [];
}

export async function fetchSetting(key: string): Promise<unknown | null> {
  const rows = (await supa(
    `/journal_settings?select=value&key=eq.${encodeURIComponent(key)}`
  )) as { value: unknown }[] | null;
  return rows && rows.length > 0 ? rows[0].value : null;
}

/* ---------------------------------------------------------------
 * نوشتن
 * --------------------------------------------------------------- */

export async function upsertReportRows(rows: ReportRow[], userToken?: string | null): Promise<void> {
  if (rows.length === 0) return;
  await supa(
    "/journal_reports",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(rows),
    },
    userToken
  );
}

export async function upsertStageRows(rows: StageRow[], userToken?: string | null): Promise<void> {
  if (rows.length === 0) return;
  await supa(
    "/roadmap_stages",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(rows),
    },
    userToken
  );
}

export async function deleteReportIds(ids: string[], userToken?: string | null): Promise<void> {
  if (ids.length === 0) return;
  await supa(`/journal_reports?id=in.(${idList(ids)})`, { method: "DELETE" }, userToken);
}

export async function deleteStageIds(ids: string[], userToken?: string | null): Promise<void> {
  if (ids.length === 0) return;
  await supa(`/roadmap_stages?id=in.(${idList(ids)})`, { method: "DELETE" }, userToken);
}

export async function upsertSetting(key: string, value: unknown, userToken?: string | null): Promise<void> {
  await supa(
    "/journal_settings",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify([{ key, value }]),
    },
    userToken
  );
}

export async function logActivity(action: string, detail: Record<string, unknown>, userToken?: string | null): Promise<void> {
  try {
    await supa(
      "/journal_activity_log",
      { method: "POST", body: JSON.stringify([{ action, detail }]) },
      userToken
    );
  } catch {
    /* ثبت تاریخچه هرگز نباید عمل اصلی را زمین بزند */
  }
}

/* ---------------------------------------------------------------
 * سازگارکننده: مدل برنامه → ردیف دیتابیس
 * --------------------------------------------------------------- */

export function toReportRow(
  r: {
    id: string;
    title?: string;
    topic?: string;
    type?: string;
    date?: string;
    description?: string;
    code?: string;
    codeLang?: string;
    progress?: number;
    status?: string;
    week?: number;
    day?: number;
    sample?: boolean;
    createdAt?: number;
  },
  nowIso: string
): ReportRow {
  return {
    id: r.id,
    week: r.week ?? 1,
    day: typeof r.day === "number" ? r.day : null,
    report_date: r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : "1970-01-01",
    title: r.title ?? "",
    topic: r.topic ?? "",
    type: r.type ?? "study",
    status: r.status ?? "completed",
    code_lang: r.codeLang ?? null,
    progress: Math.min(100, Math.max(0, r.progress ?? 0)),
    description: r.description ?? "",
    code: r.code ?? null,
    is_sample: r.sample ?? false,
    created_at: iso(r.createdAt ?? Date.now()),
    updated_at: nowIso,
  };
}

export function toStageRow(
  s: {
    id: string;
    title?: string;
    description?: string;
    points?: string[];
    status?: string;
    sample?: boolean;
  },
  position: number,
  nowIso: string
): StageRow {
  return {
    id: s.id,
    position,
    title: s.title ?? "",
    description: s.description ?? "",
    points: Array.isArray(s.points) ? s.points : [],
    status: s.status ?? "planned",
    is_sample: s.sample ?? false,
    created_at: nowIso,
    updated_at: nowIso,
  };
}

/* ---------------------------------------------------------------
 * گزارش‌های کاربران («ساخت گزارش کار من») — هر کاربرِ واردشده
 * گزارش‌های خودش را می‌سازد؛ سیاست‌های RLS اجازهٔ دیدن/نوشتن فقط
 * ردیف‌های خودش را می‌دهند و همهٔ کوئری‌ها هم با توکن خود کاربر
 * اجرا می‌شوند (خط دفاع دوم دیتابیس).
 * --------------------------------------------------------------- */

export interface UserReportRow {
  id: string;
  user_id: string;
  email: string;
  report_date: string;
  title: string;
  hours: number | null;
  content: string;
  created_at: string;
  updated_at: string;
}

/** گزارش‌های یک کاربر — جدیدترین اول (تاریخ، بعد زمان ثبت) */
export async function fetchUserReportRows(
  userId: string,
  userToken?: string | null
): Promise<UserReportRow[]> {
  const rows = (await supa(
    `/user_reports?select=*&user_id=eq.${encodeURIComponent(userId)}&order=report_date.desc,created_at.desc`,
    undefined,
    userToken
  )) as UserReportRow[] | null;
  return rows ?? [];
}

/** ثبت گزارش جدید برای کاربر — ردیف ساخته‌شده (با id سرور) برمی‌گردد */
export async function insertUserReportRow(
  row: {
    user_id: string;
    email: string;
    report_date: string;
    title: string;
    hours: number | null;
    content: string;
  },
  userToken?: string | null
): Promise<UserReportRow | null> {
  const rows = (await supa(
    "/user_reports",
    {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify([row]),
    },
    userToken
  )) as UserReportRow[] | null;
  return rows && rows.length > 0 ? rows[0] : null;
}

/** حذف گزارش کاربر — همیشه با فیلتر user_id تا هیچ ردیف دیگری حذف نشود */
export async function deleteUserReportRow(
  id: string,
  userId: string,
  userToken?: string | null
): Promise<void> {
  await supa(
    `/user_reports?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
    { method: "DELETE" },
    userToken
  );
}

/* ---------------------------------------------------------------
 * پیشنهادات («ثبت پیشنهادات» فوتر) — همه (مهمان و کاربر) می‌توانند
 * پیشنهاد ثبت کنند؛ جدول فقط INSERT عمومی دارد و هیچ‌کس از طریق
 * REST نمی‌تواند پیشنهادها را بخواند (سیاست RLS خواندن عمومی نیست).
 * --------------------------------------------------------------- */

/**
 * ثبت پیشنهاد جدید — بدون توکن کاربر (با نقش anon و سیاست insert عمومی).
 * بدون «return=representation» — چون RETURNING نیاز به مجوز SELECT هم دارد
 * و جدول عمداً فقط INSERT مجاز است.
 */
export async function insertSuggestion(row: {
  name: string;
  contact: string;
  message: string;
}): Promise<boolean> {
  await supa("/suggestions", {
    method: "POST",
    body: JSON.stringify([row]),
  });
  return true;
}
