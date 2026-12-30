"use client";

import { create } from "zustand";

/**
 * لایهٔ احراز هویت سمت مرورگر — بر بستر Supabase Auth (GoTrue) با REST خالص.
 *
 *  «ثبت‌نام»   → POST /auth/v1/signup
 *  «ورود»      → POST /auth/v1/token?grant_type=password
 *  «گوگل»      → ریدایرکت به /auth/v1/authorize?provider=google (implicit flow)
 *  «بروزرسانی» → POST /auth/v1/token?grant_type=refresh_token  (خودکار، ۲ دقیقه قبل از انقضا)
 *
 * نشست در localStorage نگه داشته می‌شود و توکن پیش از انقضا نوسازی می‌شود.
 * کلید publishable به‌صورت طراحی‌شده برای استفادهٔ عمومی است؛ داده‌های اصلی
 * همچنان فقط از مسیر /api/journal سمت سرور رد ووبد می‌شوند.
 */

const BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "";
const AUTH_STORAGE_KEY = "coding-journey-auth-v1";

export const authConfigured = Boolean(BASE && KEY);

/**
 * مالک سایت — تنها ایمیلی که گزینه‌های ویرایش را می‌بیند.
 * همهٔ کاربرانِ واردشده می‌توانند همهٔ محتوا را ببینند؛ فقط این ایمیل
 * دکمه‌های ویرایش/حذف/ثبت را دارد (سرور هم همین ایمیل را برای نوشتن می‌پذیرد).
 */
export const OWNER_EMAIL = (process.env.NEXT_PUBLIC_OWNER_EMAIL ?? "")
  .trim()
  .toLowerCase();

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_EMAIL;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // میلی‌ثانیه
  user: AuthUser;
}

interface OwnerInfo {
  userId: string;
  email: string;
  name: string;
}

interface AuthState {
  user: AuthUser | null;
  /** «loading» تا وقتی نشست بازیابی نشده؛ از هرجای UI می‌شود وضعیت را خواند */
  status: "loading" | "ready";
  /**
   * اطلاعات مالک سایت — از تنظیم «owner_user» سرور (GET /api/journal) پر می‌شود.
   * مالکیت در سرور با تطبیق ایمیل OWNER_EMAIL تأیید می‌شود؛ این فیلد فقط
   * برای نمایش نام مالک در پیام‌های نقش است.
   */
  owner: OwnerInfo | null;
  /** اگر ذخیرهٔ خودکار روی سرور به‌خاطر دسترسی مسدود شده باشد */
  syncBlocked: "auth_required" | "forbidden" | null;
  /** سرویس احراز هویت در دسترس است؟ (پروژهٔ Supabase فعال باشد) */
  authAvailable: boolean | null;
  /** آیا ارائه‌دهندهٔ گوگل در پنل Supabase فعال شده است؟ */
  googleEnabled: boolean;
  /** آیا سرور نوشتن را به احراز هویت وابسته کرده؟ (false = حالت قدیمی/بدون Supabase) */
  authEnforced: boolean | null;
  init: () => Promise<void>;
  setOwner: (owner: OwnerInfo | null) => void;
  setSyncBlocked: (reason: AuthState["syncBlocked"]) => void;
  setAuthEnforced: (enforced: boolean) => void;
}

/* ---------------------------------------------------------------
 * ذخیره و بازیابی نشست
 * --------------------------------------------------------------- */

let session: Session | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function loadStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed?.accessToken || !parsed?.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistSession(s: Session | null): void {
  session = s;
  try {
    if (s) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    /* حالت incognito و… */
  }
  scheduleRefresh();
  notify();
}

function notify(): void {
  const user = session?.user ?? null;
  useAuthStore.setState({ user, status: "ready" });
  for (const fn of listeners) fn();
}

/** توکن معتبر برای درخواست‌های API — در صورت نیاز نوسازی می‌کند */
export async function getAccessToken(): Promise<string | null> {
  if (!session) return null;
  if (session.expiresAt - Date.now() > 90_000) return session.accessToken;
  const fresh = await refreshSession();
  return fresh?.accessToken ?? null;
}

/* ---------------------------------------------------------------
 * تماس با GoTrue
 * --------------------------------------------------------------- */

function authHeaders(extra?: Record<string, string>): HeadersInit {
  return {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

interface GoTrueUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

interface GoTrueSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: GoTrueUser;
}

function mapUser(u: GoTrueUser | undefined | null): AuthUser | null {
  if (!u?.id) return null;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const firstName = typeof meta.first_name === "string" ? meta.first_name.trim() : "";
  const lastName = typeof meta.last_name === "string" ? meta.last_name.trim() : "";
  const fallback = (u.email ?? "").split("@")[0] || "کاربر";
  return {
    id: u.id,
    email: u.email ?? "",
    firstName,
    lastName,
    fullName: [firstName, lastName].filter(Boolean).join(" ") || fallback,
  };
}

function errText(payload: unknown, fallback: string): string {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (typeof p.msg === "string" && p.msg) return p.msg;
  if (typeof p.error_description === "string" && p.error_description) return p.error_description;
  if (typeof p.message === "string" && p.message) return p.message;
  return fallback;
}

function errCode(payload: unknown): string {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (typeof p.error_code === "string") return p.error_code;
  if (typeof p.error === "string") return p.error;
  return "";
}

/** تبدیل خطای فنی GoTrue به پیام فارسیِ قابل فهم */
function friendlyAuthError(payload: unknown, status: number): string {
  const code = errCode(payload);
  const raw = errText(payload, "");
  if (code === "invalid_credentials" || /invalid login credentials/i.test(raw))
    return "ایمیل یا رمز عبور اشتباه است.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(raw))
    return "ابتدا ایمیل خود را تأیید کنید (لینک تأیید برایتان ارسال شده است).";
  if (code === "user_already_exists" || /already been registered|already exists/i.test(raw))
    return "این ایمیل قبلاً ثبت شده است؛ وارد شوید.";
  if (code === "over_email_send_rate_limit" || /rate limit/i.test(raw))
    return "تعداد درخواست‌ها زیاد است؛ چند دقیقه بعد دوباره امتحان کنید.";
  if (code === "weak_password" || /password.*at least|weak/i.test(raw))
    return "رمز عبور بسیار ساده است؛ حداقل ۸ کاراکتر با حرف و عدد بگذارید.";
  if (code === "user_banned") return "این حساب مسدود شده است.";
  if (status === 0) return "اتصال به سرویس احراز هویت برقرار نشد.";
  if (status >= 500 || status === 540 || status === 542)
    return "سرویس احراز هویت موقتاً در دسترس نیست (پروژهٔ Supabase ممکن است متوقف شده باشد).";
  return raw ? `خطا: ${raw}` : "خطای نامشخص در احراز هویت.";
}

async function gotrueFetch(path: string, init?: RequestInit): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE}/auth/v1${path}`, { ...init, headers: authHeaders(init?.headers as Record<string, string> | undefined) });
  let body: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { message: text };
    }
  }
  return { status: res.status, body };
}

/* ---------------------------------------------------------------
 * نشست، نوسازی و رویدادها
 * --------------------------------------------------------------- */

async function refreshSession(): Promise<Session | null> {
  if (!session?.refreshToken) return null;
  try {
    const { status, body } = await gotrueFetch("/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (status === 200 && body && typeof body === "object") {
      const b = body as GoTrueSession;
      const user = mapUser(b.user) ?? session.user;
      const fresh: Session = {
        accessToken: b.access_token,
        refreshToken: b.refresh_token,
        expiresAt: Date.now() + b.expires_in * 1000,
        user,
      };
      persistSession(fresh);
      return fresh;
    }
    /* refresh token منقضی/باطل → خروج خودکار */
    if (status === 400 || status === 401) {
      persistSession(null);
      return null;
    }
    return session; /* خطای موقت → نشست فعلی حفظ می‌شود */
  } catch {
    return session; /* شبکه قطع → نشست فعلی حفظ می‌شود */
  }
}

function scheduleRefresh(): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  if (!session) return;
  const wait = session.expiresAt - Date.now() - 120_000;
  refreshTimer = setTimeout(() => void refreshSession(), Math.max(wait, 5_000));
}

/** نشست رسیده از ریدایرکت OAuth (implicit flow — توکن‌ها در fragment) را ذخیره می‌کند */
export function saveOAuthSession(tokens: {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: GoTrueUser;
}): AuthUser | null {
  const user = mapUser(tokens.user);
  if (!user) return null;
  persistSession({
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
    user,
  });
  void fetchAuthSettings();
  return user;
}

/** بررسی کوتاه سلامت سرویس + وضعیت ارائه‌دهندهٔ گوگل */
async function fetchAuthSettings(): Promise<void> {
  if (!authConfigured) {
    useAuthStore.setState({ authAvailable: false, googleEnabled: false });
    return;
  }
  try {
    const res = await fetch(`${BASE}/auth/v1/settings`, { headers: { apikey: KEY }, cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { external?: Record<string, boolean>; mailer_autoconfirm?: boolean };
    useAuthStore.setState({
      authAvailable: true,
      googleEnabled: Boolean(data.external?.google),
    });
  } catch {
    useAuthStore.setState({ authAvailable: false, googleEnabled: false });
  }
}

/* ---------------------------------------------------------------
 * استور سراسری
 * --------------------------------------------------------------- */

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  status: "loading",
  owner: null,
  syncBlocked: null,
  authAvailable: null,
  googleEnabled: false,
  authEnforced: null,
  init: async () => {
    session = loadStoredSession();
    if (session && session.expiresAt - Date.now() <= 60_000) {
      await refreshSession();
    }
    void fetchAuthSettings();
    notify();
  },
  setOwner: (owner) => set({ owner }),
  setSyncBlocked: (reason) => set({ syncBlocked: reason }),
  setAuthEnforced: (enforced) => set({ authEnforced: enforced }),
}));

/* ---------------------------------------------------------------
 * عملیات عمومی
 * --------------------------------------------------------------- */

export type AuthOutcome =
  | { ok: true; user: AuthUser; needsVerification?: boolean }
  | { ok: false; message: string; unavailable?: boolean };

export async function signUp(input: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}): Promise<AuthOutcome> {
  if (!authConfigured) {
    return { ok: false, unavailable: true, message: "سرویس احراز هویت هنوز تنظیم نشده است." };
  }

  /* -------------------------------------------------------------
   * مسیر اصلی: ثبت‌نام از طریق API سمت سرور (/api/auth/signup)
   * کاربر مستقیماً به‌صورت «تأییدشده» در auth.users ساخته می‌شود؛
   * هیچ ایمیلی ارسال نمی‌شود و سقف ارسال ایمیل سوپابیس دیگر
   * ثبت‌نام را زمین نمی‌زند. بعد از ساخت حساب، همان‌جا با «ورود
   * با رمز» نشست گرفته می‌شود.
   * ------------------------------------------------------------- */
  try {
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email.trim().toLowerCase(),
        password: input.password,
      }),
    });
    const body = (await res.json().catch(() => null)) as {
      ok?: boolean;
      message?: string;
      unavailable?: boolean;
      code?: string;
    } | null;

    if (res.ok && body?.ok) {
      /* حساب ساخته شد → بلافاصله نشست بگیر (grant_type=password) */
      return await signIn({ email: input.email, password: input.password });
    }
    if (body && body.unavailable !== true) {
      /* خطای منطقی روشن (ایمیل تکراری / اعتبارسنجی / نرخ) */
      return { ok: false, message: body.message ?? "ثبت‌نام انجام نشد؛ دوباره امتحان کنید." };
    }
    /* unavailable → به مسیر قدیمی بر می‌گردیم */
  } catch {
    /* خطای شبکهٔ داخلی → به مسیر قدیمی بر می‌گردیم */
  }

  /* -------------------------------------------------------------
   * مسیر پشتیبان: ثبت‌نام مستقیم روی GoTrue (رفتار قبلی) — وقتی
   * پایگاه دادهٔ سرور موقتاً در دسترس نیست.
   * ------------------------------------------------------------- */
  try {
    const { status, body } = await gotrueFetch("/signup", {
      method: "POST",
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        data: { first_name: input.firstName.trim(), last_name: input.lastName.trim() },
      }),
    });

    if (status === 200 && body && typeof body === "object") {
      const b = body as GoTrueUser & { session?: GoTrueSession | null };
      const user = mapUser(b);
      if (!user) return { ok: false, message: friendlyAuthError(body, status) };
      if (b.session) {
        persistSession({
          accessToken: b.session.access_token,
          refreshToken: b.session.refresh_token,
          expiresAt: Date.now() + b.session.expires_in * 1000,
          user,
        });
        void fetchAuthSettings();
        return { ok: true, user };
      }
      /* تأیید ایمیل لازم است */
      return { ok: true, user, needsVerification: true };
    }
    return { ok: false, message: friendlyAuthError(body, status) };
  } catch {
    return {
      ok: false,
      unavailable: true,
      message: "اتصال به سرویس احراز هویت برقرار نشد؛ پروژهٔ Supabase در دسترس نیست.",
    };
  }
}

export async function signIn(input: { email: string; password: string }): Promise<AuthOutcome> {
  if (!authConfigured) {
    return { ok: false, unavailable: true, message: "سرویس احراز هویت هنوز تنظیم نشده است." };
  }
  try {
    const { status, body } = await gotrueFetch("/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({
        email: input.email.trim().toLowerCase(),
        password: input.password,
      }),
    });
    if (status === 200 && body && typeof body === "object") {
      const b = body as GoTrueSession;
      const user = mapUser(b.user);
      if (!user) return { ok: false, message: friendlyAuthError(body, status) };
      persistSession({
        accessToken: b.access_token,
        refreshToken: b.refresh_token,
        expiresAt: Date.now() + b.expires_in * 1000,
        user,
      });
      void fetchAuthSettings();
      return { ok: true, user };
    }
    return { ok: false, message: friendlyAuthError(body, status) };
  } catch {
    return {
      ok: false,
      unavailable: true,
      message: "اتصال به سرویس احراز هویت برقرار نشد؛ پروژهٔ Supabase در دسترس نیست.",
    };
  }
}

export async function signOut(): Promise<void> {
  if (session?.accessToken && authConfigured) {
    try {
      await gotrueFetch("/logout?scope=global", { method: "POST", headers: { Authorization: `Bearer ${session.accessToken}` } });
    } catch {
      /* حتی اگر سرور جواب نداد، نشست محلی پاک می‌شود */
    }
  }
  persistSession(null);
}

export async function resendVerification(email: string): Promise<{ ok: boolean; message: string }> {
  try {
    const { status, body } = await gotrueFetch("/resend", {
      method: "POST",
      body: JSON.stringify({ type: "signup", email: email.trim().toLowerCase() }),
    });
    if (status === 200) return { ok: true, message: "ایمیل تأیید دوباره ارسال شد." };
    return { ok: false, message: friendlyAuthError(body, status) };
  } catch {
    return { ok: false, message: "اتصال به سرویس احراز هویت برقرار نشد." };
  }
}

export async function recoverPassword(email: string): Promise<{ ok: boolean; message: string }> {
  try {
    const { status, body } = await gotrueFetch("/recover", {
      method: "POST",
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    if (status === 200) return { ok: true, message: "ایمیل بازیابی رمز عبور ارسال شد." };
    return { ok: false, message: friendlyAuthError(body, status) };
  } catch {
    return { ok: false, message: "اتصال به سرویس احراز هویت برقرار نشد." };
  }
}

export function signInWithGoogle(next: string): void {
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next || "/")}`;
  window.location.href = `${BASE}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
}

/* ---------------------------------------------------------------
 * هوک‌های کمکی برای UI
 * --------------------------------------------------------------- */

/**
 * اجازهٔ ویرایش — فقط مالک سایت (ایمیل OWNER_EMAIL).
 * بقیهٔ کاربرانِ واردشده همهٔ محتوا را می‌بینند ولی هیچ دکمهٔ ویرایشی برایشان
 * نمایش داده نمی‌شود؛ سرور هم نوشتن را فقط از همان ایمیل می‌پذیرد.
 */
export function useCanEdit(): boolean {
  const user = useAuthStore((s) => s.user);
  return isOwnerEmail(user?.email);
}

/**
 * حالت «مهمان» — یعنی نوشتن‌ها به احراز هویت وابسته است و کاربر فعلاً
 * وارد نشده. در این حالت تعامل با گزارش‌ها (هفته‌ها) فرم ثبت‌نام باز می‌کند.
 */
export function useAuthGate(): boolean {
  const user = useAuthStore((s) => s.user);
  const enforced = useAuthStore((s) => s.authEnforced);
  const status = useAuthStore((s) => s.status);
  return status === "ready" && enforced === true && !user;
}

/** نسخهٔ لحظه‌ای (بدون هوک) همان useCanEdit — برای callback های پس از ورود */
export function canEditSync(): boolean {
  return isOwnerEmail(useAuthStore.getState().user?.email);
}

/** خبردادن دستی به بخش‌های خارج از React پس از تغییر نشست */
export function subscribeAuth(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function currentUserSync(): AuthUser | null {
  return session?.user ?? null;
}
