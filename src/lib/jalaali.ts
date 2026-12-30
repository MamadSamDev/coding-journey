/**
 * ابزارهای تاریخ شمسی بر پایهٔ کتابخانهٔ استاندارد jalaali-js
 * به‌همراه قالب‌بندی فارسی، ارقام فارسی و کمکی‌های فیلتر
 */
import { toJalaali, toGregorian, isLeapJalaaliYear, jalaaliMonthLength } from "jalaali-js";

export interface JDate {
  jy: number;
  jm: number;
  jd: number;
}

export { isLeapJalaaliYear, jalaaliMonthLength };

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/** هفته ایرانی: شنبه = 0 تا جمعه = 6 */
export const WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** تبدیل ارقام لاتین به فارسی */
export function faNum(input: number | string): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** رشته ISO محلی «YYYY-MM-DD» از اجزای میلادی */
export function toISO(gy: number, gm: number, gd: number): string {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

/** تبدیل رشته ISO به Date محلی (بدون مشکل منطقه زمانی) */
export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** تاریخ امروز به‌صورت ISO محلی */
export function todayISO(): string {
  const now = new Date();
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** جابه‌جایی تاریخ ISO به تعداد روز */
export function shiftISO(iso: string, days: number): string {
  const d = isoToDate(iso);
  d.setDate(d.getDate() + days);
  return toISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** تاریخ شمسی یک رشته ISO */
export function isoToJalali(iso: string): JDate {
  const d = isoToDate(iso);
  return toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate()) as JDate;
}

/** ساخت ISO از اجزای شمسی */
export function jalaliToISO(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return toISO(g.gy, g.gm, g.gd);
}

/** قالب بلند فارسی: «۱ آذر ۱۴۰۵» */
export function formatJalaliLong(iso: string): string {
  try {
    const j = isoToJalali(iso);
    return `${faNum(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${faNum(j.jy)}`;
  } catch {
    return iso;
  }
}

/** قالب کوتاه: «۱ آذر» */
export function formatJalaliShort(iso: string): string {
  const j = isoToJalali(iso);
  return `${faNum(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/** کلید ماه شمسی «1405-09» */
export function jalaliMonthKey(iso: string): string {
  const j = isoToJalali(iso);
  return `${j.jy}-${pad2(j.jm)}`;
}

/** برچسب ماه شمسی: «آذر ۱۴۰۵» */
export function jalaliMonthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return `${JALALI_MONTHS[(m || 1) - 1]} ${faNum(y)}`;
}

/** اندیس روز هفته ایرانی (شنبه=0) */
export function persianDow(d: Date): number {
  return (d.getDay() + 1) % 7;
}
