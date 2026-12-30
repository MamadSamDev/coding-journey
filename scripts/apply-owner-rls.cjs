/* اعمال تابع مالکیت ایمیلی + تنظیم کلید owner_email برای تست/پروداکشن */
const { Client } = require("pg");

require("./lib/env.cjs"); // بارگذاری .env
const fs = require("fs");
const path = require("path");

const EMAIL = process.argv[2]; // ایمیل مالک برای این اجرا
const SQL_FILE = path.join(__dirname, "owner-email-rls.sql");

async function main() {
  if (!EMAIL) {
    console.error("usage: node apply-owner-rls.cjs <owner-email>");
    process.exit(1);
  }
  const c = new Client({
    /* اطلاعات اتصال فقط از متغیرهای محیطی خوانده می‌شود (.env) */
    host: process.env.SUPABASE_DB_HOST,
    port: Number(process.env.SUPABASE_DB_PORT || 6543),
    user: process.env.SUPABASE_DB_USER,
    password: process.env.SUPABASE_DB_PASSWORD,
    database: "postgres",
    ssl: { rejectUnauthorized: false },
  });
  await c.connect();

  const sql = fs.readFileSync(SQL_FILE, "utf8");
  await c.query(sql);
  console.log("function current_owner_id updated (email-based)");

  await c.query(
    `INSERT INTO public.journal_settings (key, value, updated_at)
     VALUES ('owner_email', jsonb_build_object('email', $1::text), now())
     ON CONFLICT (key) DO UPDATE SET value = jsonb_build_object('email', $1::text), updated_at = now()`,
    [EMAIL]
  );
  const check = await c.query(`select public.current_owner_id() AS owner`);
  console.log("owner_email set to:", EMAIL, "| current_owner_id():", check.rows[0].owner ?? "(null — bootstrap open)");

  await c.end();
}

main().catch((e) => {
  console.error("apply failed:", e.message);
  process.exit(1);
});
