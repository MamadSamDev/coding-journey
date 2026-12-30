"use client";

import { Pencil } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/code-block";
import { StatusBadge, TypeChip } from "@/components/shared/ui-bits";
import { CODE_LANG_LABEL } from "@/lib/types";
import type { Report } from "@/lib/types";
import { faNum, formatJalaliLong } from "@/lib/jalaali";
import { useCanEdit } from "@/lib/auth-client";
import { Calendar } from "lucide-react";

interface ReportDetailDialogProps {
  report: Report | null;
  onOpenChange: (open: boolean) => void;
  onEdit: (report: Report) => void;
}

export function ReportDetailDialog({ report, onOpenChange, onEdit }: ReportDetailDialogProps) {
  const canEdit = useCanEdit();
  if (!report) return null;

  return (
    <Dialog open={!!report} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto slim-scroll bg-popover border-white/10 rounded-2xl shadow-2xl" dir="rtl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={report.status} />
            <TypeChip type={report.type} />
          </div>
          <DialogTitle className="text-lg font-bold leading-7">{report.title}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5" aria-hidden="true" />
              {formatJalaliLong(report.date)}
            </span>
            <span>موضوع: {report.topic}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* پیشرفت */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-muted-foreground">میزان پیشرفت</span>
              <span className="font-bold text-brand-soft">{faNum(report.progress)}٪</span>
            </div>
            <div className="h-2.5 rounded-full bg-foreground/8 overflow-hidden" role="presentation">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] transition-all"
                style={{ width: `${report.progress}%` }}
              />
            </div>
          </div>

          {/* توضیحات */}
          <p className="text-sm leading-7 text-foreground/90 whitespace-pre-wrap">
            {report.description}
          </p>

          {/* کد */}
          {report.code ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-muted-foreground">
                  کد نمونه — {report.codeLang ? CODE_LANG_LABEL[report.codeLang] : "JavaScript"}
                </h4>
              </div>
              <CodeBlock code={report.code} language={report.codeLang ?? "javascript"} />
            </div>
          ) : null}

          {canEdit && (
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onEdit(report);
              }}
              className="rounded-xl glass border-brand-500/30 hover:border-brand-500/60 text-foreground"
              variant="outline"
            >
              <Pencil className="size-4" aria-hidden="true" />
              ویرایش این گزارش
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
