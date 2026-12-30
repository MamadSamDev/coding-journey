"use client";

import { create } from "zustand";

/**
 * استور سراسری دیالوگ احراز هویت — هر جای سایت (کلیک روی هفته‌ها، دکمهٔ
 * «ورود» ناوبار، ایستگاه‌های نقشه راه و…) می‌تواند فرم ورود/ثبت‌نام را
 * همان‌جا و بدون خروج از صفحه باز کند.
 *
 * «reason» متن کوتاهی است که بالای فرم نشان داده می‌شود («برای مشاهدهٔ
 * گزارش هفتهٔ دوم…») و «after» عملیاتی است که بلافاصله بعد از ورود/ثبت‌نام
 * موفق اجرا می‌شود (مثلاً بازشدن همان هفته).
 */

export type AuthDialogMode = "signin" | "signup";

interface AuthDialogState {
  open: boolean;
  mode: AuthDialogMode;
  reason: string | null;
  /** عملیات پس از احراز هویت موفق */
  after: (() => void) | null;
  openAuth: (opts?: { mode?: AuthDialogMode; reason?: string; after?: () => void }) => void;
  closeAuth: () => void;
  /** اجرا و پاک‌کردن عملیات پس از احراز هویت موفق */
  runAfter: () => void;
}

export const useAuthDialog = create<AuthDialogState>()((set, get) => ({
  open: false,
  mode: "signup",
  reason: null,
  after: null,
  openAuth: (opts) =>
    set({
      open: true,
      mode: opts?.mode ?? "signup",
      reason: opts?.reason ?? null,
      after: opts?.after ?? null,
    }),
  closeAuth: () => set({ open: false, reason: null, after: null }),
  runAfter: () => {
    const fn = get().after;
    set({ open: false, reason: null, after: null });
    if (fn) setTimeout(fn, 0);
  },
}));

/** نسخهٔ دستی برای استفادهٔ خارج از React */
export function openAuthDialog(opts?: {
  mode?: AuthDialogMode;
  reason?: string;
  after?: () => void;
}): void {
  useAuthDialog.getState().openAuth(opts);
}
