"use client";

import {
  Award,
  ClipboardList,
  Code2,
  FilePlus2,
  Home,
  LayoutDashboard,
  Lightbulb,
  LifeBuoy,
  Map,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface GuideItem {
  icon: LucideIcon;
  title: string;
  text: string;
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    icon: Home,
    title: "خانه",
    text: "معرفی سایت و دسترسی سریع به همهٔ بخش‌ها؛ با دکمهٔ بالای صفحه به هر بخش می‌روی.",
  },
  {
    icon: LayoutDashboard,
    title: "داشبورد",
    text: "نگاه کلی به مسیر یادگیری: آمار گزارش‌ها، ساعت مطالعه، پیشرفت هر هفته و روند یادگیری در یک نگاه.",
  },
  {
    icon: ClipboardList,
    title: "گزارش‌ها",
    text: "گزارش‌های رسمی مسیر یادگیری، هفته‌به‌هفته. با دکمهٔ «نمایش کامل» جزئیات، میزان پیشرفت و کد نمونهٔ هر گزارش را می‌بینی.",
  },
  {
    icon: FilePlus2,
    title: "ساخت گزارش کار من",
    text: "گزارش‌های شخصی خودت را این‌جا ثبت کن. اگر وارد حساب کاربریت شده باشی، همهٔ گزارش‌هایت ذخیره می‌شوند و هر بار که به سایت برگردی همان‌جا منتظرت هستند.",
  },
  {
    icon: Map,
    title: "نقشه راه",
    text: "ایستگاه‌های مسیر یادگیری از مبانی تا پروژهٔ واقعی؛ هر ایستگاه نقاط کلیدی و وضعیت خودش را دارد.",
  },
  {
    icon: Code2,
    title: "کدها",
    text: "تمرین‌ها و کدهای آماده برای مرور و یادگیری عملی؛ می‌توانی کد هر تمرین را باز کنی و ببینی.",
  },
  {
    icon: Award,
    title: "دستاوردها",
    text: "نشان‌ها و مرحله‌هایی که در مسیر یادگیری طی کرده‌ای — انگیزهٔ ادامهٔ راه.",
  },
  {
    icon: Lightbulb,
    title: "ثبت پیشنهادات",
    text: "پایین صفحه در فوتر: ایده، نظر یا قابلیتی که دوست داری را بنویس و بفرست؛ بدون نیاز به حساب کاربری و کاملاً خصوصی.",
  },
];

/*
 * دیالوگ راهنمایی و استفاده از سایت.
 * پس‌زمینهٔ آن عمداً مات (bg-popover) است — نه شیشه‌ای — تا متن روی
 * پس‌زمینهٔ متحرک سایت با آن قاطی نشود و خواندن آن راحت باشد.
 */
export function SiteGuideDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-w-lg max-h-[85vh] overflow-y-auto slim-scroll bg-popover border border-white/10 rounded-2xl shadow-2xl"
      >
        <DialogHeader>
          <DialogTitle className="text-base font-extrabold">
            راهنمایی و استفاده از سایت
          </DialogTitle>
          <DialogDescription className="text-xs leading-5">
            هر بخش سایت چه‌کاری انجام می‌دهد و چطور از قابلیت‌هایش استفاده کنی.
          </DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2">
          {GUIDE_ITEMS.map((item) => (
            <li
              key={item.title}
              className="flex items-start gap-3 rounded-2xl border border-white/8 bg-foreground/[0.03] p-3.5"
            >
              <span className="size-9 rounded-xl glass shrink-0 flex items-center justify-center text-brand-soft">
                <item.icon className="size-4.5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-[13px] font-bold">{item.title}</span>
                <p className="text-[11.5px] leading-5 text-muted-foreground">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex items-start gap-3 rounded-2xl border border-brand-500/25 bg-brand-500/8 p-3.5">
          <span className="size-9 rounded-xl glass shrink-0 flex items-center justify-center text-brand-soft">
            <ShieldCheck className="size-4.5" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[13px] font-bold">دسترسی‌ها</span>
            <p className="text-[11.5px] leading-5 text-muted-foreground">
              دیدن همهٔ گزارش‌ها برای همه آزاد است و هر کاربرِ ثبت‌نام‌شده می‌تواند گزارش‌های
              شخصی خودش را بسازد؛ اما ویرایش محتوای اصلی سایت فقط توسط مالک انجام می‌شود.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-white/8 bg-foreground/[0.03] p-3.5">
          <span className="size-9 rounded-xl glass shrink-0 flex items-center justify-center text-emerald-400">
            <LifeBuoy className="size-4.5" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[13px] font-bold">سوال یا مشکل داری؟</span>
            <p className="text-[11.5px] leading-5 text-muted-foreground">
              از بخش «راهنمایی و پشتیبانی» در فوتر استفاده کن —{" "}
              <span dir="ltr" className="font-mono text-foreground/80">
                Telegram: 09302854356
              </span>{" "}
              یا{" "}
              <span dir="ltr" className="font-mono text-foreground/80">
                Instagram: @3amadati
              </span>
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
