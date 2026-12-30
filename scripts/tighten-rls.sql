-- ─────────────────────────────────────────────────────────────────────────────
-- سخت‌سازی RLS + تابع مالکیت — نسخهٔ نهایی که روی پروژه اعمال شده است
--
-- وضعیت: خواندن عمومی؛ نوشتن فقط مالک سایت. تا وقتی مالکی ثبت نشده
-- (کلید owner_user در journal_settings)، نوشتن برای بوت‌استرپ باز است؛
-- اولین کاربری که در سایت ثبت‌نام کند مالک می‌شود و بعد از آن فقط خودش
-- حق نوشتن دارد — هم در لایهٔ API و هم روی خود دیتابیس.
--
-- نکته: درخواست‌های نوشتنِ API سرور توکن کاربر را به PostgREST منتقل
-- می‌کنند تا auth.uid() درست کار کند؛ این اسکریپت دفاع دوم روی دیتابیس است.
-- ─────────────────────────────────────────────────────────────────────────────

-- تابع کمکی: مالک فعلی سایت (از journal_settings خوانده می‌شود)
CREATE OR REPLACE FUNCTION public.current_owner_id() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (SELECT value->>'userId' FROM public.journal_settings WHERE key = 'owner_user');
$$;

-- حذف سیاست‌های قدیمی/باز
DROP POLICY IF EXISTS reports_read   ON public.journal_reports;
DROP POLICY IF EXISTS reports_insert ON public.journal_reports;
DROP POLICY IF EXISTS reports_update ON public.journal_reports;
DROP POLICY IF EXISTS reports_delete ON public.journal_reports;
DROP POLICY IF EXISTS stages_read    ON public.roadmap_stages;
DROP POLICY IF EXISTS stages_insert  ON public.roadmap_stages;
DROP POLICY IF EXISTS stages_update  ON public.roadmap_stages;
DROP POLICY IF EXISTS stages_delete  ON public.roadmap_stages;
DROP POLICY IF EXISTS settings_read   ON public.journal_settings;
DROP POLICY IF EXISTS settings_insert ON public.journal_settings;
DROP POLICY IF EXISTS settings_update ON public.journal_settings;
DROP POLICY IF EXISTS log_read   ON public.journal_activity_log;
DROP POLICY IF EXISTS log_insert ON public.journal_activity_log;

DROP POLICY IF EXISTS allow_all_reports  ON public.journal_reports;
DROP POLICY IF EXISTS allow_all_stages   ON public.roadmap_stages;
DROP POLICY IF EXISTS allow_all_settings ON public.journal_settings;
DROP POLICY IF EXISTS allow_all_log      ON public.journal_activity_log;
DROP POLICY IF EXISTS public_read_reports  ON public.journal_reports;
DROP POLICY IF EXISTS public_read_stages   ON public.roadmap_stages;
DROP POLICY IF EXISTS public_read_settings ON public.journal_settings;
DROP POLICY IF EXISTS public_read_log      ON public.journal_activity_log;
DROP POLICY IF EXISTS owner_write_reports  ON public.journal_reports;
DROP POLICY IF EXISTS owner_write_stages   ON public.roadmap_stages;
DROP POLICY IF EXISTS owner_write_settings ON public.journal_settings;
DROP POLICY IF EXISTS owner_write_log      ON public.journal_activity_log;

-- خواندن عمومی (سایت عمومی است)
CREATE POLICY public_read_reports  ON public.journal_reports   FOR SELECT USING (true);
CREATE POLICY public_read_stages   ON public.roadmap_stages    FOR SELECT USING (true);
CREATE POLICY public_read_settings ON public.journal_settings  FOR SELECT USING (true);
CREATE POLICY public_read_log      ON public.journal_activity_log FOR SELECT USING (true);

-- نوشتن: تا نبودن مالک باز (بوت‌استرپ)؛ بعد از آن فقط خود مالک
CREATE POLICY owner_write_reports ON public.journal_reports
  FOR ALL TO anon, authenticated
  USING (current_owner_id() IS NULL OR auth.uid()::text = current_owner_id())
  WITH CHECK (current_owner_id() IS NULL OR auth.uid()::text = current_owner_id());

CREATE POLICY owner_write_stages ON public.roadmap_stages
  FOR ALL TO anon, authenticated
  USING (current_owner_id() IS NULL OR auth.uid()::text = current_owner_id())
  WITH CHECK (current_owner_id() IS NULL OR auth.uid()::text = current_owner_id());

CREATE POLICY owner_write_settings ON public.journal_settings
  FOR ALL TO anon, authenticated
  USING (current_owner_id() IS NULL OR auth.uid()::text = current_owner_id())
  WITH CHECK (current_owner_id() IS NULL OR auth.uid()::text = current_owner_id());

-- تاریخچهٔ تغییرات: فقط ثبت رکورد جدید (append-only)
CREATE POLICY log_insert ON public.journal_activity_log
  FOR INSERT TO anon, authenticated WITH CHECK (true);
