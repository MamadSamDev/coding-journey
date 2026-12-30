import type { Report } from "./types";
import { jalaliMonthKey } from "./jalaali";

export interface TopicStat {
  topic: string;
  count: number;
  avgProgress: number;
}

export interface Stats {
  activityDays: number;
  topicsCount: number;
  exercisesDone: number;
  projectsDone: number;
  reportsCount: number;
  overallProgress: number;
  completedCount: number;
  inProgressCount: number;
  plannedCount: number;
  topics: TopicStat[];
  monthKeys: string[];
  /** تعداد گزارش‌های دارای کد نمونه */
  codeSamples: number;
}

export function computeStats(reports: Report[]): Stats {
  /* روزهای استراحت فعالیت واقعی نیستند و در آمار نبایید لحاظ شوند */
  const active = reports.filter((r) => r.type !== "rest");
  const dates = new Set(active.map((r) => r.date));
  const topicMap = new Map<string, { count: number; sum: number }>();
  const months = new Set<string>();
  let exercisesDone = 0;
  let projectsDone = 0;
  let completedCount = 0;
  let inProgressCount = 0;
  let plannedCount = 0;
  let codeSamples = 0;

  for (const r of active) {
    months.add(jalaliMonthKey(r.date));
    if (r.status === "completed") completedCount += 1;
    else if (r.status === "in-progress") inProgressCount += 1;
    else plannedCount += 1;
    if (r.type === "exercise" && r.status === "completed") exercisesDone += 1;
    if (r.type === "project" && r.status === "completed") projectsDone += 1;
    if (r.code && r.code.trim().length > 0) codeSamples += 1;

    const key = r.topic.trim();
    if (key) {
      const prev = topicMap.get(key) ?? { count: 0, sum: 0 };
      topicMap.set(key, { count: prev.count + 1, sum: prev.sum + r.progress });
    }
  }

  const topics: TopicStat[] = Array.from(topicMap.entries())
    .map(([topic, v]) => ({
      topic,
      count: v.count,
      avgProgress: Math.round(v.sum / v.count),
    }))
    .sort((a, b) => b.count - a.count || b.avgProgress - a.avgProgress);

  const overall =
    active.length === 0
      ? 0
      : Math.round(active.reduce((s, r) => s + (r.progress || 0), 0) / active.length);

  return {
    activityDays: dates.size,
    topicsCount: topicMap.size,
    exercisesDone,
    projectsDone,
    reportsCount: active.length,
    overallProgress: overall,
    completedCount,
    inProgressCount,
    plannedCount,
    topics,
    monthKeys: Array.from(months).sort((a, b) => (a < b ? 1 : -1)),
    codeSamples,
  };
}

/** درصد تکمیل نقشهٔ راه */
export function roadmapProgress(stages: { status: string }[]): number {
  if (stages.length === 0) return 0;
  const done = stages.filter((s) => s.status === "completed").length;
  return Math.round((done / stages.length) * 100);
}
