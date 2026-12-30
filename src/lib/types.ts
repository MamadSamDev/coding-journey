/** مدل‌های دادهٔ گزارش کار برنامه‌نویسی */

export type ActivityStatus = "completed" | "in-progress" | "planned";
export type ActivityType = "study" | "exercise" | "project" | "rest";
export type CodeLang = "javascript" | "typescript" | "python" | "html" | "css" | "json" | "bash";

export interface Report {
  id: string;
  title: string;
  topic: string;
  type: ActivityType;
  /** تاریخ ISO میلادی «YYYY-MM-DD» — نمایش و فیلتر به شمسی */
  date: string;
  description: string;
  code?: string;
  codeLang?: CodeLang;
  /** ۰ تا ۱۰۰ */
  progress: number;
  status: ActivityStatus;
  /** شمارهٔ هفتهٔ یادگیری (۱ = هفتهٔ اول) */
  week?: number;
  /** شمارهٔ روز در هفتهٔ مربوطه (۱ تا ۷) */
  day?: number;
  /** آیا این رکورد از داده‌های نمونه است */
  sample?: boolean;
  createdAt: number;
}

export interface RoadmapStage {
  id: string;
  title: string;
  description: string;
  points: string[];
  status: ActivityStatus;
  sample?: boolean;
}

/** محتوای قابل ویرایش یک ایستگاه نقشهٔ راه */
export interface StageContentPatch {
  title: string;
  description: string;
  points: string[];
}

export interface ReportInput {
  title: string;
  topic: string;
  type: ActivityType;
  date: string;
  description: string;
  code?: string;
  codeLang?: CodeLang;
  progress: number;
  status: ActivityStatus;
  week: number;
  day: number;
}

export const STATUS_LABEL: Record<ActivityStatus, string> = {
  completed: "تکمیل‌شده",
  "in-progress": "در حال انجام",
  planned: "برنامه‌ریزی‌شده",
};

export const TYPE_LABEL: Record<ActivityType, string> = {
  study: "مطالعه",
  exercise: "تمرین",
  project: "پروژه",
  rest: "استراحت",
};

/** برچسب روزهای هفته از ۱ تا ۷ */
export const DAY_LABELS: string[] = [
  "روز اول",
  "روز دوم",
  "روز سوم",
  "روز چهارم",
  "روز پنجم",
  "روز ششم",
  "روز هفتم",
];

/** برچسب فارسی شمارهٔ هفته؛ مثلاً ۱ → «هفتهٔ اول» */
export function weekLabel(week: number): string {
  const ordinals = ["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم", "هشتم", "نهم", "دهم"];
  const suffix = ordinals[week - 1] ?? faNumSafe(week);
  return `هفتهٔ ${suffix}`;
}

function faNumSafe(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

/** برچسب کامل یک روز از یک هفته؛ مثلاً «روز سوم هفتهٔ دوم» */
export function dayLabel(week: number, day: number): string {
  return `${DAY_LABELS[day - 1] ?? `روز ${faNumSafe(day)}`} ${weekLabel(week)}`;
}

export const TOTAL_DAYS_PER_WEEK = 7;

/** انتخاب روز خالی از یک هفته، برای پیش‌فرض فرم گزارش */
export interface SlotPreset {
  week: number;
  day: number;
}

export const CODE_LANG_LABEL: Record<CodeLang, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  html: "HTML",
  css: "CSS",
  json: "JSON",
  bash: "Bash",
};
