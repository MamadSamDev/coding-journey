"use client";

import { useAppStore } from "./store";
import { getAccessToken, useAuthStore } from "./auth-client";
import type { Report, RoadmapStage } from "./types";

/**
 * همگام‌سازی مرکزی داده‌ها بین مرورگر و سرور.
 *
 * مشکل: داده‌ها فقط در localStorage مرورگر ذخیره می‌شدند؛ بنابراین وقتی سایت
 * روی آدرس دیگر (نسخهٔ منتشرشده) باز می‌شد، گزارش‌های هفتهٔ دوم خالی دیده می‌شدند.
 *
 * راه‌حل: سرور منبع اصلی داده است.
 *  ۱) بعد از بازیابی localStorage، وضعیت سرور خوانده می‌شود.
 *  ۲) اگر سرور خالی باشد، دادهٔ همین مرورگر (از جمله نوشته‌های واقعی کاربر)
 *     به‌صورت خودکار به سرور منتقل می‌شود.
 *  ۳) اگر سرور داده داشته باشد، با دادهٔ محلی «بدون از بین بردن محتوا» ترکیب
 *     می‌شود: محتوای پرشده بر محتوای خالی مقدم است و در حالت برابر، نسخهٔ سرور.
 *  ۴) هر تغییر بعد از آن به‌صورت خودکار (با تأخیر کوتاه) روی سرور ذخیره می‌شود.
 */

interface JournalBlob {
  reports: Report[];
  stages: RoadmapStage[];
  weekAnchor?: string;
}

let initialized = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let lastPushedJson = "";
/** تا اولین خواندن سرور، هیچ push خودکاری انجام نمی‌شود (جلوگیری از رونویسی داده با seed) */
let firstSyncDone = false;

const ANCHOR_RE = /^\d{4}-\d{2}-\d{2}$/;

function hasReportContent(r: Report): boolean {
  return Boolean((r.title ?? "").trim() || (r.description ?? "").trim());
}

function hasStageContent(s: RoadmapStage): boolean {
  return (
    Boolean((s.title ?? "").trim()) ||
    Boolean((s.description ?? "").trim()) ||
    (Array.isArray(s.points) ? s.points : []).length > 0
  );
}

/** حذف رکوردهای خراب/بی‌شناسه از آرایه‌های رسیده از سرور */
function validReports(list: unknown[]): Report[] {
  return list.filter(
    (r): r is Report => Boolean(r) && typeof (r as Report).id === "string"
  );
}

function validStages(list: unknown[]): RoadmapStage[] {
  return list.filter(
    (s): s is RoadmapStage => Boolean(s) && typeof (s as RoadmapStage).id === "string"
  );
}

/**
 * ترکیب غیرمخرب دو نسخه: برای هر شناسه، نسخه‌ای که «محتوا دارد» بر نسخهٔ خالی
 * مقدم است؛ اگر هر دو پر باشند یا هر دو خالی، نسخهٔ سرور ملاک است.
 * رکوردهایی که فقط در سرور هستند هم اضافه می‌شوند تا هیچ داده‌ای گم نشود.
 */
function mergeReports(localR: Report[], serverR: Report[]): Report[] {
  const serverById = new Map(serverR.map((r) => [r.id, r]));
  const merged: Report[] = [];
  const seen = new Set<string>();

  for (const lr of localR) {
    seen.add(lr.id);
    const sr = serverById.get(lr.id);
    if (!sr) {
      merged.push(lr);
      continue;
    }
    merged.push(!hasReportContent(sr) && hasReportContent(lr) ? lr : sr);
  }
  for (const sr of serverR) {
    if (!seen.has(sr.id)) merged.push(sr);
  }
  return merged;
}

function mergeStages(localS: RoadmapStage[], serverS: RoadmapStage[]): RoadmapStage[] {
  const serverById = new Map(serverS.map((s) => [s.id, s]));
  const merged: RoadmapStage[] = [];
  const seen = new Set<string>();

  for (const ls of localS) {
    seen.add(ls.id);
    const ss = serverById.get(ls.id);
    if (!ss) {
      merged.push(ls);
      continue;
    }
    merged.push(!hasStageContent(ss) && hasStageContent(ls) ? ls : ss);
  }
  for (const ss of serverS) {
    if (!seen.has(ss.id)) merged.push(ss);
  }
  return merged;
}

/** ارسال وضعیت کامل فعلی به سرور (اگر با آخرین وضعیت ارسال‌شده تفاوت داشته باشد) */
async function pushToServer(): Promise<boolean> {
  if (!firstSyncDone) return true;
  const { reports, stages, weekAnchor } = useAppStore.getState();
  const payload = JSON.stringify({ reports, stages, weekAnchor });
  if (payload === lastPushedJson) return true;

  try {
    const token = await getAccessToken();
    const res = await fetch("/api/journal", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: payload,
      keepalive: true,
    });
    if (res.ok) {
      lastPushedJson = payload;
      useAuthStore.getState().setSyncBlocked(null);
      return true;
    }
    if (res.status === 401 || res.status === 403) {
      /* سرور نوشتن را به احراز هویت وابسته کرده؛ تا ورود، همگام‌سازی متوقف می‌شود */
      useAuthStore
        .getState()
        .setSyncBlocked(res.status === 403 ? "forbidden" : "auth_required");
    }
    return false;
  } catch {
    return false;
  }
}

/** بعد از ورود/خروج یا رفع مسدودی، دوباره تلاش می‌کند */
export function retrySyncToServer(): void {
  lastPushedJson = "";
  firstSyncDone = true;
  void pushToServer();
}

/** با هر تغییر وضعیت، ذخیرهٔ خودکار با تأخیر کوتاه زمان‌بندی می‌شود */
function markLocalEdit(): void {
  if (!firstSyncDone) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void pushToServer();
  }, 800);
}

/** خواندن وضعیت سرور و ترکیب آن با وضعیت فعلی مرورگر */
export async function syncFromServer(): Promise<void> {
  let blob: JournalBlob | null = null;
  let meta: {
    authEnforced?: boolean;
    owner?: unknown;
  } | null = null;

  try {
    const token = await getAccessToken();
    const res = await fetch("/api/journal", {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (res.ok) {
      const data = await res.json();
      meta = {
        authEnforced: typeof data?.authEnforced === "boolean" ? data.authEnforced : undefined,
        owner: data?.owner ?? null,
      };
      if (data && data.empty !== true && Array.isArray(data.reports) && Array.isArray(data.stages)) {
        blob = {
          reports: validReports(data.reports),
          stages: validStages(data.stages),
          weekAnchor: typeof data.weekAnchor === "string" ? data.weekAnchor : undefined,
        };
      }
    }
    /* پاسخ غیر ok یا خطای شبکه → دادهٔ محلی دست‌نخورده می‌ماند */
  } catch {
    return;
  }

  /* وضعیت مالکیت و قفل ویرایش از پاسخ سرور */
  const auth = useAuthStore.getState();
  if (typeof meta?.authEnforced === "boolean") {
    auth.setAuthEnforced(meta.authEnforced);
    if (!meta.authEnforced && auth.syncBlocked) auth.setSyncBlocked(null);
  }
  auth.setOwner((meta?.owner as typeof auth.owner) ?? null);

  /* از اینجا به بعد push خودکار مجاز است (چه سرور داده داشت، چه خطا داد) */
  firstSyncDone = true;

  if (!blob) {
    /* سرور هنوز داده‌ای ندارد → هرچه در این مرورگر ذخیره شده به سرور منتقل می‌شود */
    void pushToServer();
    return;
  }

  try {
    const local = useAppStore.getState();
    const mergedReports = mergeReports(local.reports, blob.reports);
    const mergedStages = mergeStages(local.stages, blob.stages);
    const mergedAnchor =
      blob.weekAnchor && ANCHOR_RE.test(blob.weekAnchor) ? blob.weekAnchor : local.weekAnchor;

    useAppStore.setState({
      reports: mergedReports,
      stages: mergedStages,
      weekAnchor: mergedAnchor,
    });
    /* اگر ترکیب، چیزی به وضعیت سرور اضافه کرده باشد، ذخیرهٔ خودکار آن را می‌فرستد */
  } catch (error) {
    console.error("[journal-sync] merge failed:", error);
  }
}

/** ثبت پایش تغییرات استور؛ فقط یک‌بار باید صدا زده شود */
export function initJournalSync(): void {
  if (initialized) return;
  initialized = true;

  useAppStore.subscribe((state, prev) => {
    if (
      state.reports !== prev.reports ||
      state.stages !== prev.stages ||
      state.weekAnchor !== prev.weekAnchor
    ) {
      markLocalEdit();
    }
  });
}
