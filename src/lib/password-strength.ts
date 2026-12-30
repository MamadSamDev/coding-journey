/** سنجش قدرت رمز عبور — خروجی ۰ تا ۴ (مشترک بین صفحهٔ احراز هویت و دیالوگ) */
export function passwordScore(pw: string): number {
  let s = 0;
  if (pw.length >= 8) s += 1;
  if (pw.length >= 12) s += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s += 1;
  if (/\d/.test(pw)) s += 1;
  if (/[^A-Za-z0-9]/.test(pw)) s += 1;
  return Math.min(4, s);
}

export const STRENGTH_LABEL = ["خیلی ضعیف", "ضعیف", "متوسط", "خوب", "عالی"];

export const STRENGTH_COLOR = [
  "bg-rose-500",
  "bg-orange-500",
  "bg-amber-400",
  "bg-lime-400",
  "bg-emerald-400",
];
