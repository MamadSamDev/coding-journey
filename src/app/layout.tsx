import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "مسیر من در دنیای برنامه‌نویسی",
  description:
    "داشبورد تعاملی گزارش کار برنامه‌نویسی: مسیر یادگیری، فعالیت‌ها، تمرین‌ها، پروژه‌ها و دستاوردها",
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#05060f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground min-h-screen flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
          <Toaster dir="rtl" position="top-center" richColors closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
