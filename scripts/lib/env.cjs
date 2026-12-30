/* بارگذاری سادهٔ فایل .env بدون هیچ وابستگی (فقط متغیرهای تعریف‌نشده را پر می‌کند) */
const fs = require("fs");
const path = require("path");

const envPath = path.join(__dirname, "..", "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

/* اتصال مستقیم PostgreSQL فقط برای اسکریپت‌های مدیریتی است؛
 * اگر متغیرها تنظیم نباشند، به‌جای خطای رمز نامفهوم، همین‌جا متوقف می‌شویم. */
if (!process.env.SUPABASE_DB_HOST || !process.env.SUPABASE_DB_USER || !process.env.SUPABASE_DB_PASSWORD) {
  console.error("خطا: متغیرهای SUPABASE_DB_HOST / SUPABASE_DB_USER / SUPABASE_DB_PASSWORD در فایل .env تنظیم نشده‌اند.");
  console.error("نمونه: .env.example را به .env کپی و مقدارها را از Project Settings → Database بردارید.");
  process.exit(1);
}
