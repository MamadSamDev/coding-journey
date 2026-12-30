/* ساخت جدول «گزارش‌های کاربران» (ساخت گزارش کار من) + سیاست‌های RLS
 * هر کاربر فقط به ردیف‌های خودش دسترسی دارد (auth.uid() = user_id).
 * اجرا: node scripts/create-user-reports.cjs
 */
const { Client } = require("pg");

require("./lib/env.cjs"); // بارگذاری .env

const DDL = `
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null default '',
  report_date date not null default current_date,
  title text not null default '',
  hours numeric(4,1),
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_reports_user_id_idx
  on public.user_reports (user_id, report_date desc, created_at desc);

alter table public.user_reports enable row level security;

drop policy if exists "user_reports_select_own" on public.user_reports;
drop policy if exists "user_reports_insert_own" on public.user_reports;
drop policy if exists "user_reports_update_own" on public.user_reports;
drop policy if exists "user_reports_delete_own" on public.user_reports;

create policy "user_reports_select_own" on public.user_reports
  for select to authenticated
  using (auth.uid() = user_id);

create policy "user_reports_insert_own" on public.user_reports
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "user_reports_update_own" on public.user_reports
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_reports_delete_own" on public.user_reports
  for delete to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_reports to authenticated;
`;

async function main() {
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

  await c.query(DDL);
  console.log("DDL applied: table user_reports + RLS policies");

  const table = await c.query(
    `select column_name, data_type from information_schema.columns
     where table_schema = 'public' and table_name = 'user_reports' order by ordinal_position`
  );
  console.log("columns:", table.rows.map((r) => `${r.column_name}:${r.data_type}`).join(", "));

  const policies = await c.query(
    `select policyname, cmd from pg_policies
     where schemaname = 'public' and tablename = 'user_reports' order by policyname`
  );
  console.log("policies:", policies.rows.map((r) => `${r.policyname}(${r.cmd})`).join(", "));

  const rls = await c.query(
    `select relrowsecurity from pg_class where relname = 'user_reports' and relnamespace = 'public'::regnamespace`
  );
  console.log("RLS enabled:", rls.rows[0] ? rls.rows[0].relrowsecurity : "?");

  await c.query("notify pgrst, 'reload schema';");
  console.log("PostgREST schema reload notified");

  await c.end();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
