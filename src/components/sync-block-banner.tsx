"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ShieldAlert } from "lucide-react";
import { useAuthStore } from "@/lib/auth-client";

/**
 * بنر وضعیت همگام‌سازی:
 *  - auth_required → دکمهٔ «ورود / ثبت‌نام» حالا داخل ناوبار است و اینجا
 *    چیزی نشان داده نمی‌شود.
 *  - forbidden → کاربر وارد شده ولی مالک نیست؛ متن نقش نشان داده می‌شود.
 */
export function SyncBlockBanner() {
  const blocked = useAuthStore((s) => s.syncBlocked);
  const owner = useAuthStore((s) => s.owner);

  return (
    <AnimatePresence>
      {blocked === "forbidden" && (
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
                <ShieldAlert className="size-4" aria-hidden="true" />
              </span>
              <p className="text-[12px] leading-5 text-foreground/85 flex-1 min-w-[220px]">
                ویرایش سایت فقط توسط مالک انجام می‌شود
                {owner?.name ? (
                  <>
                    {" "}(<span className="font-bold text-amber-300">{owner.name}</span>)
                  </>
                ) : null}
                ; تغییرات شما فقط روی همین مرورگر ذخیره می‌شود.
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
