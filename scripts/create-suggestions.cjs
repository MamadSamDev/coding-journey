/* ساخت جدول «پیشنهادات» (ثبت پیشنهادات فوتر) + سیاست‌های RLS
 * همه (کاربر و مهمان) می‌توانند پیشنهاد ثبت کنند، اما هیچ‌کس از طریق
 * REST نمی‌تواند پیشنهادها را بخواند (فقط INSERT مجاز است) — خواندن
 * فقط با اتصال مستقیم مالک (postgres) انجام می‌شود.
 * اجرا: node scripts/create-suggestions.cjs
 */
const { Client } = require("pg");

require("./lib/env.cjs"); // بارگذاری .env

const DDL = `
create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  contact text not null default '',
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists suggestions_created_at_idx
  on public.suggestions (created_at desc);

alter table public.suggestions enable row level security;

drop policy if exists "suggestions_insert_public" on public.suggestions;

create policy "suggestions_insert_public" on public.suggestions
  for insert to anon, authenticated
  with check (true);

/* فقط INSERT — هیچ grant ای برای select/update/delete به نقش‌های عمومی داده نمی‌شود */
grant insert on public.suggestions to anon, authenticated;

/* امنیت بیشتر: revoke همهٔ دسترسی‌های غیر insert (Supabase پیش‌فرض ALL می‌دهد؛
 * با RLS خواندن عمومی از قبل مسدود است، این فقط خط دفاع سوم است) */
revoke select, update, delete, truncate, references, trigger
  on public.suggestions from anon, authenticated;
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
  console.log("DDL applied: table suggestions + RLS insert-only policy");

  const table = await c.query(
    `select column_name, data_type from information_schema.columns
     where table_schema = 'public' and table_name = 'suggestions' order by ordinal_position`
  );
  console.log("columns:", table.rows.map((r) => `${r.column_name}:${r.data_type}`).join(", "));

  const policies = await c.query(
    `select policyname, cmd from pg_policies
     where schemaname = 'public' and tablename = 'suggestions' order by policyname`
  );
  console.log("policies:", policies.rows.map((r) => `${r.policyname}(${r.cmd})`).join(", "));

  const grants = await c.query(
    `select privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and table_name = 'suggestions'
       and grantee in ('anon', 'authenticated')
     order by privilege_type`
  );
  console.log("public grants:", grants.rows.map((r) => r.privilege_type).join(", ") || "(none)");

  const rls = await c.query(
    `select relrowsecurity from pg_class where relname = 'suggestions' and relnamespace = 'public'::regnamespace`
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
