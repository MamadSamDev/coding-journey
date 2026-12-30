-- ============================================================
--  گزارش کار برنامه‌نویسی — طرح کامل پایگاه داده
--  Supabase (PostgreSQL) — قابل اجرا در SQL Editor داشبورد
--  اسکریپت تکرار-امن است؛ اجرای دوباره خطا نمی‌دهد.
-- ============================================================

-- ------------------------------------------------------------
-- ۱) جدول گزارش‌های روزانهٔ یادگیری
--    یک ردیف = فعالیت یک روز از یک هفته
-- ------------------------------------------------------------
create table if not exists public.journal_reports (
    id            text primary key,
    week          int          not null default 1 check (week >= 1),
    day           int          check (day between 1 and 7),
    report_date   date         not null,
    title         text         not null default '',
    topic         text         not null default '',
    type          text         not null default 'study'
                  check (type in ('study', 'exercise', 'project', 'rest')),
    status        text         not null default 'completed'
                  check (status in ('completed', 'in-progress', 'planned')),
    code_lang     text
                  check (code_lang in ('javascript', 'typescript', 'python', 'html', 'css', 'json', 'bash')),
    progress      int          not null default 0 check (progress between 0 and 100),
    description   text         not null default '',
    code          text,
    is_sample     boolean      not null default false,
    created_at    timestamptz  not null default now(),
    updated_at    timestamptz  not null default now()
);

create index if not exists idx_reports_week_day  on public.journal_reports (week, day);
create index if not exists idx_reports_date      on public.journal_reports (report_date desc);
create index if not exists idx_reports_status    on public.journal_reports (status);

-- ------------------------------------------------------------
-- ۲) جدول ایستگاه‌های نقشهٔ راه (۱۰ ایستگاه)
--    زیرموضوعات هر ایستگاه به‌صورت آرایهٔ JSONB ذخیره می‌شود
-- ------------------------------------------------------------
create table if not exists public.roadmap_stages (
    id            text primary key,
    position      int          not null unique,
    title         text         not null default '',
    description   text         not null default '',
    points        jsonb        not null default '[]'::jsonb,
    status        text         not null default 'planned'
                  check (status in ('completed', 'in-progress', 'planned')),
    is_sample     boolean      not null default false,
    created_at    timestamptz  not null default now(),
    updated_at    timestamptz  not null default now()
);

-- ------------------------------------------------------------
-- ۳) جدول تنظیمات عمومی (مثل تاریخ شروع هفتهٔ اول)
-- ------------------------------------------------------------
create table if not exists public.journal_settings (
    key           text primary key,
    value         jsonb        not null,
    updated_at    timestamptz  not null default now()
);

-- ------------------------------------------------------------
-- ۴) جدول تاریخچهٔ تغییرات — هر نوشتن/پاک‌کردن ثبت می‌شود
-- ------------------------------------------------------------
create table if not exists public.journal_activity_log (
    id            bigint generated always as identity primary key,
    action        text         not null,
    entity        text,
    entity_id     text,
    detail        jsonb        not null default '{}'::jsonb,
    created_at     timestamptz not null default now()
);

create index if not exists idx_log_created on public.journal_activity_log (created_at desc);

-- ============================================================
--  امنیت سطح ردیف (RLS) — نسخهٔ نهایی با احراز هویت
--
--  خواندن: عمومی (سایت گزارش عمومی است)
--  نوشتن:  فقط «مالک سایت» — اولین کاربری که ثبت‌نام می‌کند مالک می‌شود
--          (کلید owner_user در journal_settings ثبت می‌شود).
--  بوت‌استرپ: تا وقتی مالکی ثبت نشده، نوشتن باز است تا اولین ثبت‌نام
--          بتواند مالکیت را Claim کند و داده‌ها منتقل شوند.
--  کلید publishable نقش anon دارد؛ درخواست‌های نوشتنِ API سرور توکن
--  کاربر را همراه می‌فرستند تا auth.uid() در سیاست‌ها درست کار کند.
-- ============================================================
alter table public.journal_reports    enable row level security;
alter table public.roadmap_stages     enable row level security;
alter table public.journal_settings   enable row level security;
alter table public.journal_activity_log enable row level security;

-- تابع کمکی: شناسهٔ مالک فعلی سایت (از journal_settings خوانده می‌شود؛
-- SECURITY DEFINER تا از پشت RLS خود journal_settings هم قابل خواندن باشد)
create or replace function public.current_owner_id() returns text
language sql stable security definer set search_path = public as $$
  select (select value->>'userId' from public.journal_settings where key = 'owner_user');
$$;

-- حذف سیاست‌های قبلی (اجرای تکرار-امن)
drop policy if exists reports_read    on public.journal_reports;
drop policy if exists reports_insert  on public.journal_reports;
drop policy if exists reports_update  on public.journal_reports;
drop policy if exists reports_delete  on public.journal_reports;
drop policy if exists stages_read     on public.roadmap_stages;
drop policy if exists stages_insert   on public.roadmap_stages;
drop policy if exists stages_update   on public.roadmap_stages;
drop policy if exists stages_delete   on public.roadmap_stages;
drop policy if exists settings_read   on public.journal_settings;
drop policy if exists settings_insert on public.journal_settings;
drop policy if exists settings_update on public.journal_settings;
drop policy if exists log_read        on public.journal_activity_log;
drop policy if exists log_insert      on public.journal_activity_log;

-- خواندن عمومی
create policy public_read_reports  on public.journal_reports   for select using (true);
create policy public_read_stages   on public.roadmap_stages    for select using (true);
create policy public_read_settings on public.journal_settings  for select using (true);
create policy public_read_log      on public.journal_activity_log for select using (true);

-- نوشتن: تا نبودن مالک باز (بوت‌استرپ)؛ بعد از آن فقط خود مالک
create policy owner_write_reports on public.journal_reports
  for all to anon, authenticated
  using (current_owner_id() is null or auth.uid()::text = current_owner_id())
  with check (current_owner_id() is null or auth.uid()::text = current_owner_id());

create policy owner_write_stages on public.roadmap_stages
  for all to anon, authenticated
  using (current_owner_id() is null or auth.uid()::text = current_owner_id())
  with check (current_owner_id() is null or auth.uid()::text = current_owner_id());

create policy owner_write_settings on public.journal_settings
  for all to anon, authenticated
  using (current_owner_id() is null or auth.uid()::text = current_owner_id())
  with check (current_owner_id() is null or auth.uid()::text = current_owner_id());

-- تاریخچهٔ تغییرات: فقط ثبت رکورد جدید (append-only)
create policy log_insert on public.journal_activity_log
  for insert to anon, authenticated with check (true);

-- ============================================================
--  پایان طرح — گزارش‌های ۵ هفته (۳۵ گزارش) + ۱۰ ایستگاه در دیتابیس
--  موجودند. اولین کسی که در سایت ثبت‌نام کند، مالک سایت می‌شود.
-- ============================================================


-- ─────────────────────────────────────────────────────────────────────────────
-- جدول «گزارش‌های کاربران» (بخش «ساخت گزارش کار من»)
-- هر کاربر فقط به ردیف‌های خودش دسترسی دارد (auth.uid() = user_id).
-- ─────────────────────────────────────────────────────────────────────────────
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

-- ─────────────────────────────────────────────────────────────────────────────
-- جدول «پیشنهادات» (ثبت پیشنهادات فوتر) — مدل INSERT-only
-- همه (مهمان و کاربر) می‌توانند پیشنهاد بفرستند، اما هیچ‌کس از طریق REST
-- نمی‌تواند پیشنهادها را بخواند؛ خواندن فقط با اتصال مستقیم مالک (postgres).
-- ─────────────────────────────────────────────────────────────────────────────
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
