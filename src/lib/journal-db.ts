import { DatabaseSync } from "node:sqlite";

/**
 * لایهٔ دسترسی مستقیم به پایگاه دادهٔ گزارش کار با SQLite داخلی Node.
 *
 * چرا Prisma نه؟ در نسخهٔ منتشرشدهٔ سایت (Node بدون کتابخانه‌های بومی اضافه)
 * بارگذاری موتور بومی Prisma با خطا مواجه می‌شد؛ ماژول داخلی node:sqlite
 * بدون هیچ وابستگی بومی، همان فایل پایگاه داده را می‌خواند و می‌نویسد.
 *
 * جدول و ستون‌ها همان ساختاری هستند که Prisma ساخته است تا داده‌های موجود
 * (۲۱ گزارش سه هفته + ۱۰ ایستگاه) بدون هیچ تغییری خوانده شوند.
 */

let cachedDb: DatabaseSync | null = null;

function resolveDbPath(): string {
  const url = process.env.DATABASE_URL ?? "file:./db/custom.db";
  return url.replace(/^file:/, "");
}

export function journalDb(): DatabaseSync {
  if (cachedDb) return cachedDb;

  const db = new DatabaseSync(resolveDbPath());

  /* اگر پایگاه داده تازه باشد، جدول را با همان ساختار Prisma می‌سازد */
  db.exec(`
    CREATE TABLE IF NOT EXISTS "JournalData" (
      "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
      "reports" TEXT NOT NULL,
      "stages" TEXT NOT NULL,
      "weekAnchor" TEXT,
      "updatedAt" DATETIME NOT NULL,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  cachedDb = db;
  return db;
}
