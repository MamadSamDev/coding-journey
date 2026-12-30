"use client";

import { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { JalaliDatePicker } from "./jalali-date-picker";
import { useAppStore } from "@/lib/store";
import {
  CODE_LANG_LABEL,
  STATUS_LABEL,
  TOTAL_DAYS_PER_WEEK,
  TYPE_LABEL,
  dayLabel,
  weekLabel,
} from "@/lib/types";
import type { ActivityStatus, ActivityType, CodeLang, Report, SlotPreset } from "@/lib/types";
import { faNum, shiftISO, todayISO } from "@/lib/jalaali";

const reportSchema = z.object({
  title: z.string().trim().min(2, "عنوان باید حداقل ۲ نویسه باشد").max(120, "عنوان بیش از حد طولانی است"),
  topic: z.string().trim().min(2, "موضوع را مشخص کنید").max(60, "موضوع بیش از حد طولانی است"),
  type: z.enum(["study", "exercise", "project", "rest"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ نامعتبر است"),
  status: z.enum(["completed", "in-progress", "planned"]),
  progress: z.number().min(0, "حداقل ۰").max(100, "حداکثر ۱۰۰"),
  description: z.string().trim().min(5, "توضیحات باید حداقل ۵ نویسه باشد").max(2000, "توضیحات بیش از حد طولانی است"),
  code: z.string().max(6000, "کد بیش از حد طولانی است").optional().or(z.literal("")),
  codeLang: z.enum(["javascript", "typescript", "python", "html", "css", "json", "bash"]).optional(),
  week: z.number().int().min(1, "حداقل هفتهٔ ۱").max(104, "هفتهٔ نامعتبر"),
  day: z.number().int().min(1, "حداقل روز ۱").max(TOTAL_DAYS_PER_WEEK, "روز نامعتبر"),
});

type ReportFormValues = z.infer<typeof reportSchema>;

interface ReportFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** در حالت ویرایش، گزارش موجود */
  editing: Report | null;
  /** روز خالی که فرم برای آن باز شده است */
  preset: SlotPreset | null;
}

export function ReportFormDialog({ open, onOpenChange, editing, preset }: ReportFormDialogProps) {
  const addReport = useAppStore((s) => s.addReport);
  const updateReport = useAppStore((s) => s.updateReport);
  const allReports = useAppStore((s) => s.reports);
  const weekAnchor = useAppStore((s) => s.weekAnchor);
  const topics = useMemo(() => allReports.map((r) => r.topic), [allReports]);

  /** تاریخ پیشنهادی بر اساس هفته و روز انتخابی */
  const slotDate = (week: number, day: number) =>
    shiftISO(weekAnchor, (week - 1) * TOTAL_DAYS_PER_WEEK + (day - 1));

  /** گزینه‌های هفته: تا یکی بیشتر از آخرین هفتهٔ موجود، حداقل تا هفتهٔ دوم */
  const weekOptions = useMemo(() => {
    const maxWeek = allReports.reduce((m, r) => Math.max(m, r.week ?? 1), 2);
    return Array.from({ length: Math.min(maxWeek + 1, 104) }, (_, i) => i + 1);
  }, [allReports]);

  const defaultValues = useMemo<ReportFormValues>(
    () => ({
      title: "",
      topic: "",
      type: "study",
      date: todayISO(),
      status: "in-progress",
      progress: 50,
      description: "",
      code: "",
      codeLang: "javascript",
      week: 2,
      day: 1,
    }),
    []
  );

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportSchema),
    defaultValues,
  });

  /* پرکردن فرم هنگام باز شدن */
  useEffect(() => {
    if (open) {
      if (editing) {
        form.reset({
          title: editing.title,
          topic: editing.topic,
          type: editing.type,
          date: editing.date,
          status: editing.status,
          progress: editing.progress,
          description: editing.description,
          code: editing.code ?? "",
          codeLang: editing.codeLang ?? "javascript",
          week: editing.week ?? 1,
          day: editing.day ?? 1,
        });
      } else {
        const week = preset?.week ?? 2;
        const day = preset?.day ?? 1;
        form.reset({
          ...defaultValues,
          week,
          day,
          date: slotDate(week, day),
        });
      }
    }
  }, [open, editing, preset, form, defaultValues, weekAnchor]);

  const uniqueTopics = useMemo(() => Array.from(new Set(topics)).filter(Boolean), [topics]);

  const onSubmit = (values: ReportFormValues) => {
    const payload = {
      ...values,
      week: values.week,
      day: values.day,
      code: values.code && values.code.trim().length > 0 ? values.code : undefined,
      codeLang: values.code && values.code.trim().length > 0 ? values.codeLang : undefined,
    };
    if (editing) {
      updateReport(editing.id, payload);
      toast.success("گزارش با موفقیت به‌روزرسانی شد", { description: values.title });
    } else {
      addReport(payload);
      toast.success(`گزارش ${dayLabel(values.week, values.day)} ثبت شد`, { description: values.title });
    }
    onOpenChange(false);
  };

  const status = useWatch({ control: form.control, name: "status" });
  const codeValue = useWatch({ control: form.control, name: "code" });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto slim-scroll glass-strong" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {editing ? "ویرایش گزارش" : "ثبت گزارش جدید"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "اطلاعات این فعالیت را ویرایش کنید؛ آمار داشبورد بلافاصله به‌روز می‌شود."
              : "فعالیت یادگیری امروز خود را ثبت کنید تا در مسیر و آمار نمایش داده شود."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid sm:grid-cols-2 gap-4">
            {/* عنوان */}
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>عنوان فعالیت</FormLabel>
                  <FormControl>
                    <Input placeholder="مثال: تمرین حلقه‌های تودرتو" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* موضوع */}
            <FormField
              control={form.control}
              name="topic"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>موضوع آموزشی</FormLabel>
                  <FormControl>
                    <div className="contents">
                      <Input list="topic-suggestions" placeholder="مثال: حلقه‌ها" {...field} />
                      <datalist id="topic-suggestions">
                        {uniqueTopics.map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* نوع فعالیت */}
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>نوع فعالیت</FormLabel>
                  <Select onValueChange={(v) => field.onChange(v as ActivityType)} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="انتخاب کنید" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(Object.keys(TYPE_LABEL) as ActivityType[]).map((t) => (
                        <SelectItem key={t} value={t}>
                          {TYPE_LABEL[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* هفته */}
            <FormField
              control={form.control}
              name="week"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>هفتهٔ یادگیری</FormLabel>
                  <Select
                    onValueChange={(v) => {
                      const week = Number(v);
                      field.onChange(week);
                      /* در حالت ثبت جدید، تاریخ به‌صورت خودکار با هفته همگام می‌شود */
                      if (!editing) {
                        const day = form.getValues("day") || 1;
                        form.setValue("date", slotDate(week, day));
                      }
                    }}
                    value={String(field.value)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="انتخاب هفته" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {weekOptions.map((w) => (
                        <SelectItem key={w} value={String(w)}>
                          {weekLabel(w)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* روز هفته */}
            <FormField
              control={form.control}
              name="day"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>روز هفته</FormLabel>
                  <Select
                    onValueChange={(v) => {
                      const day = Number(v);
                      field.onChange(day);
                      if (!editing) {
                        const week = form.getValues("week") || 1;
                        form.setValue("date", slotDate(week, day));
                      }
                    }}
                    value={String(field.value)}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="انتخاب روز" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Array.from({ length: TOTAL_DAYS_PER_WEEK }, (_, i) => i + 1).map((d) => (
                        <SelectItem key={d} value={String(d)}>
                          روز {faNum(d)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* تاریخ شمسی */}
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>تاریخ (شمسی)</FormLabel>
                  <FormControl>
                    <JalaliDatePicker id="report-date" value={field.value} onChange={field.onChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* وضعیت */}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>وضعیت</FormLabel>
                  <Select
                    onValueChange={(v) => {
                      field.onChange(v as ActivityStatus);
                      /* همگام‌سازی پیشرفت با وضعیت */
                      if (v === "completed") form.setValue("progress", 100);
                      else if (v === "planned") form.setValue("progress", 0);
                    }}
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="انتخاب کنید" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(Object.keys(STATUS_LABEL) as ActivityStatus[]).map((s) => (
                        <SelectItem key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* پیشرفت */}
            <FormField
              control={form.control}
              name="progress"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <FormLabel>میزان پیشرفت</FormLabel>
                    <span className="text-sm font-bold text-brand-soft">{faNum(field.value)}٪</span>
                  </div>
                  <FormControl>
                    <Slider
                      value={[field.value]}
                      min={0}
                      max={100}
                      step={5}
                      onValueChange={(v) => field.onChange(v[0])}
                      aria-label="میزان پیشرفت"
                      className="[&_[data-slot=slider-range]]:bg-gradient-to-l [&_[data-slot=slider-range]]:from-[#8b5cf6] [&_[data-slot=slider-range]]:to-[#22d3ee]"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* توضیحات */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>توضیحات فعالیت</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder="چه چیزی یاد گرفتید؟ چه چالشی داشتید؟ نتیجه چه بود؟"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* کد نمونه */}
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>کد یا مثال تمرینی (اختیاری)</FormLabel>
                  <FormControl>
                    <Textarea
                      dir="ltr"
                      rows={5}
                      className="font-mono text-[12.5px] text-start bg-[#0d1022]/60 border-white/10"
                      placeholder="// کد خود را اینجا بنویسید..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* زبان کد */}
            {codeValue && codeValue.trim().length > 0 && (
              <FormField
                control={form.control}
                name="codeLang"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>زبان کد</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(v as CodeLang)}
                      value={field.value ?? "javascript"}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(Object.keys(CODE_LANG_LABEL) as CodeLang[]).map((l) => (
                          <SelectItem key={l} value={l}>
                            {CODE_LANG_LABEL[l]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <DialogFooter className="sm:col-span-2 gap-2 mt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                className="rounded-xl"
              >
                انصراف
              </Button>
              <Button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0"
              >
                {form.formState.isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                {editing ? "ذخیره تغییرات" : "ثبت گزارش"}
              </Button>
            </DialogFooter>
            {status === "completed" && !editing && (
              <p className="sm:col-span-2 text-[11px] text-muted-foreground -mt-2">
                نشان «اولین قدم» ممکن است با ثبت این گزارش فعال شود.
              </p>
            )}
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
