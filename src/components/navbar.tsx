"use client";

import { useEffect, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import {
  Award,
  BookOpen,
  Code2,
  FilePlus2,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map,
  Menu,
  Moon,
  Sun,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut, useAuthStore } from "@/lib/auth-client";
import { openAuthDialog } from "@/lib/auth-dialog";
import { SiteGuideDialog } from "@/components/site-guide-dialog";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import { useActiveSection } from "@/hooks/use-active-section";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { id: "home", label: "خانه", icon: Home },
  { id: "dashboard", label: "داشبورد", icon: LayoutDashboard },
  { id: "reports", label: "گزارش‌ها", icon: ClipboardList },
  { id: "my-report", label: "ساخت گزارش کار من", icon: FilePlus2 },
  { id: "roadmap", label: "نقشه راه", icon: Map },
  { id: "code", label: "کدها", icon: Code2 },
  { id: "achievements", label: "دستاوردها", icon: Award },
] as const;

const SECTION_IDS = NAV_ITEMS.map((i) => i.id);

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const active = useActiveSection(SECTION_IDS);
  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);

  const handleSignOut = async () => {
    await signOut();
    toast.info("از حساب خارج شدی؛ تغییرات فقط روی همین مرورگر ذخیره می‌شود.");
  };

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goTo = useMemo(
    () =>
      (id: string) => {
        setMenuOpen(false);
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      },
    []
  );

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return (
    <>
      {/* نوار پیشرفت اسکرول */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: progress, transformOrigin: "right center" }}
        className="fixed top-0 inset-x-0 h-[3px] z-[60] bg-gradient-to-l from-[#8b5cf6] via-[#a78bfa] to-[#22d3ee]"
      />

      <header className="fixed top-3 inset-x-0 z-50 px-3 sm:px-4">
        <nav
          aria-label="ناوبری اصلی"
          className={cn(
            "mx-auto max-w-6xl rounded-2xl glass-strong flex items-center gap-2 px-3 sm:px-4 h-14 transition-shadow duration-300",
            scrolled && "shadow-[0_10px_40px_-12px_rgba(139,92,246,0.35)]"
          )}
        >
          {/* لوگو */}
          <button
            type="button"
            onClick={() => goTo("home")}
            className="flex items-center gap-2.5 shrink-0 group"
            aria-label="رفتن به ابتدای صفحه"
          >
            <span className="size-9 rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] flex items-center justify-center text-white shadow-[0_6px_18px_-4px_rgba(139,92,246,0.6)] transition-transform group-hover:scale-105">
              <Code2 className="size-5" aria-hidden="true" />
            </span>
            <span className="hidden sm:block font-extrabold text-sm">مسیر یادگیری</span>
          </button>

          {/* لینک‌ها — دسکتاپ */}
          <ul className="hidden lg:flex items-center gap-1 mx-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = active === item.id;
              return (
                <li key={item.id} className="relative">
                  <button
                    type="button"
                    onClick={() => goTo(item.id)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "relative z-10 flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                      isActive
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        className="absolute inset-0 -z-10 rounded-xl bg-accent border border-brand-500/30"
                        aria-hidden="true"
                      />
                    )}
                    <item.icon className="size-3.5" aria-hidden="true" />
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* اکشن‌ها */}
          <div className="flex items-center gap-2 ms-auto lg:ms-0">
            {/* احراز هویت */}
            {authStatus === "loading" ? (
              <span className="size-9 rounded-xl bg-foreground/5 animate-pulse" aria-hidden="true" />
            ) : user ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="منوی حساب کاربری"
                  className="size-9 rounded-xl glass flex items-center justify-center text-[13px] font-extrabold text-white bg-gradient-to-br from-[#8b5cf6] to-[#22d3ee] border-0 shadow-[0_4px_14px_-4px_rgba(139,92,246,0.7)] hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
                >
                  {(user.firstName || user.fullName || "ک").trim().charAt(0)}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="glass-strong rounded-2xl border-white/10 min-w-56">
                  <DropdownMenuLabel className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-bold">{user.fullName}</span>
                    <span dir="ltr" className="text-[11px] font-normal text-muted-foreground text-start">{user.email}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="bg-white/8" />
                  <DropdownMenuItem
                    onClick={handleSignOut}
                    className="rounded-xl text-rose-300 focus:text-rose-200 focus:bg-rose-500/10 cursor-pointer"
                  >
                    <LogOut className="size-3.5" aria-hidden="true" />
                    خروج از حساب
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button
                type="button"
                onClick={() => openAuthDialog({ mode: "signin", reason: "برای ثبت گزارش‌های خود وارد حساب شوید." })}
                aria-label="ورود یا ثبت‌نام"
                className="h-9 rounded-xl glass flex items-center gap-1.5 px-3 text-[13px] font-bold text-muted-foreground hover:text-foreground hover:border-brand-500/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
              >
                <LogIn className="size-4" aria-hidden="true" />
                ورود / ثبت‌نام
              </button>
            )}

            {/* راهنمایی و استفاده از سایت — فقط دسکتاپ (در موبایل داخل منوی همبرگری هست) */}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="راهنمایی و استفاده از سایت"
              title="راهنمایی و استفاده از سایت"
              className="hidden lg:flex size-9 rounded-xl glass items-center justify-center text-muted-foreground hover:text-foreground hover:border-brand-500/40 transition-colors"
            >
              <BookOpen className="size-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "تغییر به تم روشن" : "تغییر به تم تیره"}
              className="size-9 rounded-xl glass flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-brand-500/40 transition-colors"
            >
              <Sun className="size-4 transition-transform duration-300 dark:hidden" aria-hidden="true" />
              <Moon className="hidden size-4 transition-transform duration-300 dark:block" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => goTo("reports")}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#8b5cf6] to-[#22d3ee] px-4 h-9 text-[13px] font-bold text-white shadow-[0_6px_20px_-6px_rgba(139,92,246,0.7)] hover:opacity-90 active:scale-95 transition"
            >
              ثبت گزارش
            </button>

            {/* منوی موبایل */}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="باز کردن منو"
              aria-expanded={menuOpen}
              className="lg:hidden size-9 rounded-xl glass flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            >
              <Menu className="size-4.5" aria-hidden="true" />
            </button>
          </div>
        </nav>

        {/* منوی کشویی موبایل */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="lg:hidden mx-auto max-w-6xl mt-2 rounded-2xl panel-solid p-2 shadow-2xl origin-top"
            >
              <ul className="grid grid-cols-2 gap-1.5">
                {NAV_ITEMS.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => goTo(item.id)}
                      className={cn(
                        "w-full flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                        active === item.id
                          ? "bg-accent text-foreground border border-brand-500/30"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                      )}
                    >
                      <item.icon className="size-4" aria-hidden="true" />
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>

              {/* راهنمایی و استفاده از سایت */}
              <div className="mt-2 border-t border-white/8 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setGuideOpen(true);
                  }}
                  className="w-full flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <BookOpen className="size-4" aria-hidden="true" />
                  راهنمایی و استفاده از سایت
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* راهنمایی و استفاده از سایت */}
      <SiteGuideDialog open={guideOpen} onOpenChange={setGuideOpen} />
    </>
  );
}
