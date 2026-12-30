"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Database, RotateCcw, X, Zap } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { hasSampleData, useAppStore } from "@/lib/store";
import { useCanEdit } from "@/lib/auth-client";

const DISMISS_KEY = "sample-banner-dismissed";

export function SampleBanner() {
  const reports = useAppStore((s) => s.reports);
  const stages = useAppStore((s) => s.stages);
  const clearAll = useAppStore((s) => s.clearAll);
  const restoreSamples = useAppStore((s) => s.restoreSamples);

  const [visible, setVisible] = useState(false);
  const [confirm, setConfirm] = useState<"clear" | "restore" | null>(null);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      dismissed = false;
    }
    /* نمایش پس از مونت اولیه برای جلوگیری از ناهماهنگی سرور/کلاینت */
    const t = setTimeout(() => setVisible(!dismissed), 50);
    return () => clearTimeout(t);
  }, []);

  const hasSamples = hasSampleData(reports, stages);
  const canEdit = useCanEdit();
  const show = hasSamples && visible;

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35 }}
            className="overflow-hidden"
            role="status"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-24">
              <div className="rounded-2xl glass border-amber-500/25 bg-amber-500/8 flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="size-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0">
                  <Database className="size-4" aria-hidden="true" />
                </span>
                <p className="text-[12px] leading-5 text-foreground/85 flex-1 min-w-[220px]">
                  در حال مشاهده <span className="font-bold text-amber-300">داده‌های نمونه</span> هستید؛
                  همه گزارش‌ها و وضعیت مراحل، قابل ویرایش و حذف هستند و به‌محض ثبت گزارش خودتان، آمار واقعی می‌شود.
                </p>
                <div className="flex items-center gap-2">
                  {canEdit && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirm("restore")}
                        className="h-8 rounded-lg text-xs text-muted-foreground hover:text-foreground"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        بازنشانی نمونه‌ها
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setConfirm("clear")}
                        className="h-8 rounded-lg text-xs bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0"
                      >
                        <Zap className="size-3.5" aria-hidden="true" />
                        شروع از صفر
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setVisible(false);
                      try {
                        sessionStorage.setItem(DISMISS_KEY, "1");
                      } catch {
                        /* ignore */
                      }
                    }}
                    aria-label="بستن اطلاع‌رسانی"
                    className="size-8 rounded-lg p-0 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent dir="rtl" className="glass-strong max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-bold">
              {confirm === "clear" ? "شروع از صفر؟" : "بازنشانی داده‌های نمونه؟"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "clear"
                ? "همه گزارش‌ها حذف می‌شوند؛ ایستگاه‌های نقشه‌ٔ راه دست‌نخورده می‌مانند. این تغییر روی نسخه‌ٔ منتشرشده‌ٔ سایت هم اعمال می‌شود."
                : "همه گزارش‌ها و وضعیت مراحل با داده‌های نمونهٔ اولیه جایگزین می‌شود. داده‌های فعلی حذف خواهند شد."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl">انصراف</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm === "clear") {
                  clearAll();
                  toast.success("همه داده‌ها پاک شد؛ از صفر شروع کنید!");
                } else {
                  restoreSamples();
                  toast.success("داده‌های نمونه بازنشانی شد");
                }
                setConfirm(null);
              }}
              className="rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90"
            >
              تایید و اجرا
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
