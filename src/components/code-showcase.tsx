"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Code2, FileCode2, FolderOpen, SquareTerminal } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { EmptyState } from "@/components/shared/ui-bits";
import { CodeBlock } from "@/components/code-block";
import { useAppStore } from "@/lib/store";
import { CODE_LANG_LABEL } from "@/lib/types";
import type { CodeLang } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

function scrollToReports() {
  document.getElementById("reports")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function CodeShowcase() {
  const reports = useAppStore((s) => s.reports);

  const withCode = useMemo(
    () => reports.filter((r) => r.code && r.code.trim().length > 0),
    [reports]
  );

  const [activeId, setActiveId] = useState<string | null>(null);
  const active = useMemo(() => {
    if (withCode.length === 0) return null;
    const found = withCode.find((r) => r.id === activeId);
    return found ?? withCode[0];
  }, [withCode, activeId]);

  return (
    <section id="code" className="relative py-24 scroll-mt-24 overflow-hidden" aria-label="نمایش کدها">
      <div className="absolute top-10 start-1/3 size-[340px] rounded-full bg-[#22d3ee]/7 blur-[110px] pointer-events-none" aria-hidden="true" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          icon={Code2}
          eyebrow="گالری کد"
          title="نمونه کدهای تمرین‌ها"
          description="نمونه کدهای ثبت‌شده در گزارش‌ها، با هایلایت سینتکس، شماره خط و امکان کپی — دقیقاً مثل یک محیط توسعه واقعی."
        />

        {withCode.length === 0 ? (
          <EmptyState
            icon={FileCode2}
            title="هنوز کدی برای نمایش وجود ندارد"
            description="در فرم گزارش، فیلد «کد نمونه» را پر کنید تا کدهای شما با هایلایت سینتکس اینجا نمایش داده شوند."
            action={
              <Button
                type="button"
                onClick={scrollToReports}
                className="rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] text-white hover:opacity-90 border-0"
              >
                <Plus className="size-4" aria-hidden="true" />
                ثبت گزارش با کد نمونه
              </Button>
            }
          />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl overflow-hidden glass-strong shadow-[0_30px_90px_-30px_rgba(139,92,246,0.45)]"
          >
            {/* نوار عنوان پنجره */}
            <div className="flex items-center gap-2 px-4 h-11 border-b border-white/8 bg-white/[0.03]" dir="ltr">
              <span className="size-3 rounded-full bg-[#ff5f57]/90" aria-hidden="true" />
              <span className="size-3 rounded-full bg-[#febc2e]/90" aria-hidden="true" />
              <span className="size-3 rounded-full bg-[#28c840]/90" aria-hidden="true" />
              <span className="mx-auto inline-flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                <SquareTerminal className="size-3.5" aria-hidden="true" />
                code-samples — visual studio code
              </span>
            </div>

            {/* تب‌ها */}
            <div
              role="tablist"
              aria-label="انتخاب نمونه کد"
              className="flex items-stretch gap-1 overflow-x-auto no-scrollbar border-b border-white/8 bg-white/[0.02] px-2 pt-2"
            >
              {withCode.map((r) => {
                const isActive = active?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveId(r.id)}
                    className={cn(
                      "inline-flex items-center gap-2 whitespace-nowrap rounded-t-xl px-4 py-2.5 text-xs font-medium border-t border-x transition-colors max-w-[220px]",
                      isActive
                        ? "glass border-brand-500/40 text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-foreground/4"
                    )}
                  >
                    <FileCode2 className="size-3.5 shrink-0 text-brand-soft" aria-hidden="true" />
                    <span className="truncate">{r.title}</span>
                  </button>
                );
              })}
            </div>

            {/* بدنه */}
            {active && (
              <div className="p-4 sm:p-5 bg-[#0a0d1e]/40">
                <CodeBlock
                  key={active.id}
                  code={active.code ?? ""}
                  language={active.codeLang ?? "javascript"}
                  className="min-h-[120px]"
                />

                {/* توضیح کد */}
                <div className="mt-4 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 rounded-lg glass px-2.5 py-1 text-muted-foreground">
                      <FolderOpen className="size-3.5 text-brand-soft" aria-hidden="true" />
                      {active.topic}
                    </span>
                    <span className="rounded-lg glass px-2.5 py-1 text-muted-foreground">
                      زبان: {active.codeLang ? CODE_LANG_LABEL[active.codeLang as CodeLang] : "JavaScript"}
                    </span>
                    <span className="text-muted-foreground/70 font-mono" dir="ltr">
                      {active.code?.split("\n").length} lines
                    </span>
                  </div>
                  <p className="text-[13px] leading-6 text-foreground/80">{active.description}</p>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </section>
  );
}
