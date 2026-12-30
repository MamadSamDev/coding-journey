-- ─────────────────────────────────────────────────────────────────────────────
-- مالکیت با ایمیل — نسخهٔ جدید تابع current_owner_id
--
-- مالک سایت = کاربری در auth.users که ایمیلش برابر «owner_email» است
-- (کلید owner_email در journal_settings؛ اگر نبود، مقدار پیش‌فرض پایین).
-- تا وقتی آن ایمیل ثبت‌نام نکرده، تابع NULL برمی‌گرداند و بوت‌استرپ
-- (نوشتن باز برای گرفتن مالکیت) مثل قبل کار می‌کند — لایهٔ API هم
-- نوشتن را فقط از همان ایمیل می‌پذیرد.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.current_owner_id() returns text
language sql stable security definer set search_path = public, auth as $$
  select (
    select u.id::text
    from auth.users u
    where lower(u.email) = coalesce(
            nullif((select lower(value->>'email') from public.journal_settings where key = 'owner_email'), ''),
            ''  -- مقدار پیش‌فرض خالی: تا وقتی owner_email را تنظیم نکرده‌اید، تابع NULL برمی‌گرداند (فاز بوت‌استرپ)
          )
    limit 1
  );
$$;
