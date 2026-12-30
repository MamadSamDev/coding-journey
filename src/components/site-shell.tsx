"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Code2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { initJournalSync, retrySyncToServer, syncFromServer } from "@/lib/journal-sync";
import { useAuthStore } from "@/lib/auth-client";
import { ParticlesBackground } from "@/components/fx/backgrounds";
import { Navbar } from "@/components/navbar";
import { AuthDialog } from "@/components/auth/auth-dialog";
import { SampleBanner } from "@/components/sample-banner";
import { SyncBlockBanner } from "@/components/sync-block-banner";
import { Hero } from "@/components/hero";
import { Dashboard } from "@/components/dashboard";
import { ReportsSection } from "@/components/reports/reports-section";
import { MyReportSection } from "@/components/my-report/my-report-section";
import { RoadmapSection } from "@/components/roadmap";
import { CodeShowcase } from "@/components/code-showcase";
import { Achievements } from "@/components/achievements";
import { BackToTop } from "@/components/back-to-top";
import { Footer } from "@/components/footer";

/** اسپلش زیبا هنگام بارگذاری داده‌ها */
function Splash() {
  return (
    <div className="fixed inset-0 z-[100] bg-background flex flex-col items-center justify-center gap-5">
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="size-16 rounded-2xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_0_40px_rgba(139,92,246,0.5)]"
      >
        <Code2 className="size-8" aria-hidden="true" />
      </motion.div>
      <div className="size-7 rounded-full border-2 border-white/10 border-t-[#22d3ee] animate-spin" aria-hidden="true" />
      <p className="text-xs text-muted-foreground">در حال آماده‌سازی مسیر شما…</p>
    </div>
  );
}

export function SiteShell() {
  const [ready, setReady] = useState(false);

  /* بازیابی داده‌های localStorage و سپس همگام‌سازی با سرور پس از اولین رندر */
  useEffect(() => {
    initJournalSync();
    void useAuthStore.getState().init();

    /* با تغییر نشست (ورود/خروج) نقش بیننده تازه می‌شود و همگام‌سازی دوباره تلاش می‌کند */
    const unsubAuth = useAuthStore.subscribe((s, prev) => {
      if (s.user?.id !== prev.user?.id) {
        void syncFromServer();
        retrySyncToServer();
      }
    });

    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        /* دادهٔ سرور با دادهٔ این مرورگر ترکیب می‌شود؛ اگر سرور خالی باشد،
           نوشته‌های همین مرورگر به‌صورت خودکار روی سرور ذخیره می‌شوند */
        void syncFromServer();
        /* تاخیر کوتاه برای نمایش اسپلش و جلوگیری از پرش بصری */
        setTimeout(() => setReady(true), 350);
      }
    };
    const unsub = useAppStore.persist.onFinishHydration(finish);
    try {
      void useAppStore.persist.rehydrate();
    } catch {
      finish();
    }
    const fallback = setTimeout(finish, 1200);
    return () => {
      unsubAuth();
      unsub();
      clearTimeout(fallback);
    };
  }, []);

  return (
    <>
      <AnimatePresence>
        {!ready && (
          <motion.div
            key="splash"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <Splash />
          </motion.div>
        )}
      </AnimatePresence>

      {ready && (
        <>
          <ParticlesBackground />

          <div className="min-h-screen flex flex-col">
            <Navbar />
            <main className="flex-1">
              <SyncBlockBanner />
              <SampleBanner />
              <Hero />
              <Dashboard />
              <ReportsSection />
              <MyReportSection />
              <RoadmapSection />
              <CodeShowcase />
              <Achievements />
            </main>
            <Footer />
          </div>

          <BackToTop />
          <AuthDialog />
        </>
      )}
    </>
  );
}
