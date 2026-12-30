"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  ActivityStatus,
  Report,
  ReportInput,
  RoadmapStage,
  StageContentPatch,
} from "./types";
import { buildSampleReports, buildSampleStages, buildWeekAnchor } from "./seed";

interface AppState {
  reports: Report[];
  stages: RoadmapStage[];
  /** تاریخ شروع هفتهٔ اول؛ روزهای خالی هفته‌های بعدی بر اساس آن تاریخ‌گذاری می‌شوند */
  weekAnchor: string;
  addReport: (input: ReportInput) => void;
  updateReport: (id: string, input: ReportInput) => void;
  deleteReport: (id: string) => void;
  setStageStatus: (id: string, status: ActivityStatus) => void;
  /** ویرایش محتوای ایستگاه (عنوان، توضیح، زیرموضوعات و اختیاراً وضعیت) */
  updateStage: (id: string, patch: StageContentPatch & { status?: ActivityStatus }) => void;
  clearAll: () => void;
  restoreSamples: () => void;
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      reports: buildSampleReports(),
      stages: buildSampleStages(),
      weekAnchor: buildWeekAnchor(),

      addReport: (input) =>
        set((state) => ({
          reports: [
            {
              ...input,
              id: newId(),
              createdAt: Date.now(),
            },
            ...state.reports,
          ],
        })),

      updateReport: (id, input) =>
        set((state) => ({
          reports: state.reports.map((r) =>
            r.id === id
              ? {
                  ...r,
                  ...input,
                  week: input.week ?? r.week ?? 1,
                  day: input.day ?? r.day,
                  sample: false,
                }
              : r
          ),
        })),

      deleteReport: (id) =>
        set((state) => ({
          reports: state.reports.filter((r) => r.id !== id),
        })),

      setStageStatus: (id, status) =>
        set((state) => ({
          stages: state.stages.map((s) =>
            s.id === id ? { ...s, status, sample: false } : s
          ),
        })),

      updateStage: (id, patch) =>
        set((state) => ({
          stages: state.stages.map((s) =>
            s.id === id ? { ...s, ...patch, sample: false } : s
          ),
        })),

      /* فقط گزارش‌ها پاک می‌شوند؛ ایستگاه‌های نقشهٔ راه دست‌نخورده می‌مانند */
      clearAll: () => set({ reports: [] }),

      restoreSamples: () =>
        set({
          reports: buildSampleReports(),
          stages: buildSampleStages(),
        }),
    }),
    {
      /* نسخهٔ ۳: نقشهٔ راه ۱۰ ایستگاهی + ایستگاه‌های خالی هفتهٔ دوم */
      name: "coding-journey-v3",
      skipHydration: true,
    }
  )
);

/**
 * آیا هنوز گزارش نمونه‌ای در فهرست گزارش‌ها وجود دارد؟
 * فقط گزارش‌ها ملاک هستند؛ داده‌های واقعی کاربر هرگز با نمونه‌ها اشتباه گرفته نمی‌شوند.
 */
export function hasSampleData(reports: Report[], stages: RoadmapStage[]): boolean {
  void stages;
  return reports.some((r) => r.sample);
}
