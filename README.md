# مسیر یادگیری (Coding Journey)

سایت شخصی گزارشِ کارِ یادگیری برنامه‌نویسی — کاملاً فارسی و راست‌به‌چپ، با طراحی شیشه‌ای تیره (Glassmorphism)، احراز هویت کامل و دو لایهٔ ذخیره‌سازی (Supabase + SQLite).

هر هفتهٔ یادگیری شامل ۷ روزِ گزارش است؛ در کنارش نقشهٔ راه ۱۰ ایستگاهی، داشبورد آماری زنده، سیستم نشان‌ها (دستاوردها)، گزارش‌سازِ شخصی برای هر کاربر و پنل دریافت پیشنهاد.

> 🌐 نسخهٔ آنلاین: [coding-journey-n1qo.zai-ai.site](https://coding-journey-n1qo.zai-ai.site)

| صفحهٔ اصلی (هیرو و ناوبری) | داشبورد آماری |
| :---: | :---: |
| ![هیرو](docs/screenshots/hero.png) | ![داشبورد](docs/screenshots/dashboard.png) |

**گزارش‌ها با جست‌وجو و فیلتر:**

![گزارش‌ها](docs/screenshots/reports.png)

---

## ✨ امکانات

- **گزارش هفتگی**: تب‌های انیمیشنی هر هفته با ۷ اسلات روزانه (عنوان، موضوع، نوع تمرین، درصد پیشرفت، توضیحات و کد نمونه)
- **گزارش‌ها با جست‌وجو و فیلتر**: جست‌وجوی متنی + فیلتر وضعیت/موضوع/تاریخ و صفحه‌بندی، همراه دیالوگ «نمایش کامل» هر گزارش
- **ساخت گزارش کار من**: هر کاربرِ واردشده گزارش‌های شخصی خودش را ثبت می‌کند (تقویم جلالی، ساعت مطالعه، متن آزاد) — ذخیره در جدول `user_reports` با RLS شخصی («هر کاربر فقط دادهٔ خودش»)
- **راهنمایی و استفاده از سایت**: دیالوگ راهنمای داخل نوار بالای صفحه (دسکتاپ و موبایل) که کار هر بخش را توضیح می‌دهد
- **ثبت پیشنهادات**: فرم امن در فوتر — بدون نیاز به حساب؛ با Rate-limit سروری، فیلد تلهٔ Honeypot و مدل INSERT-only در دیتابیس (هیچ‌کس نمی‌تواند پیشنهادهای دیگران را بخواند)
- **نقشهٔ راه**: ۱۰ ایستگاه از مبانی تا پروژهٔ واقعی، با وضعیت پیشرفت هر ایستگاه
- **دستاوردها**: نشان‌ها بر اساس عملکرد واقعیِ گزارش‌ها
- **داشبورد**: آمار زندهٔ روزها، ساعت‌ها، روند ۱۲ هفته و درصد پیشرفت کلی
- **احراز هویت حرفه‌ای**: ثبت‌نام/ورود با ایمیل + ورود با گوگل + بازیابی رمز، روی مسیر `/auth` با طراحی شیشه‌ای
- **مالکیت سایت**: فقط ایمیلِ تعریف‌شده در `.env` اجازهٔ ویرایش محتوای اصلی را دارد؛ بقیه بازدیدکننده‌اند
- **ذخیره‌سازی دو لایه**: Supabase (PostgreSQL از طریق REST) + SQLite محلی به‌عنوان پشتیبان/حالت آفلاین، با همگام‌سازی خودکار (debounce ۸۰۰ms)
- **تم تیره/روشن**، فونت وزیرمتن، انیمیشن‌های Framer Motion و نوار پیشرفت اسکرول

## 🛠 تکنولوژی‌ها

| لایه | ابزار |
|---|---|
| فریم‌ورک | Next.js 16 (App Router, standalone) + React 19 |
| زبان | TypeScript |
| استایل | Tailwind CSS v4 + shadcn/ui |
| انیمیشن | Framer Motion |
| دیتابیس اصلی | Supabase (PostgreSQL از طریق PostgREST) |
| دیتابیس پشتیبان | SQLite (ماژول داخلی `node:sqlite`) |
| احراز هویت | Supabase Auth (GoTrue) + ثبت‌نام سمت سرور با Pooler |
| مدیریت state | Zustand + TanStack Query |
| اعتبارسنجی | Zod |

## 📁 ساختار پروژه

```
coding-journey/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/signup/route.ts   ← ثبت‌نام بدون ارسال ایمیل (مستقیم در auth.users)
│   │   │   ├── journal/route.ts       ← همگام‌سازی گزارش‌ها (GET/PUT) با Supabase + fallback
│   │   │   ├── my-reports/route.ts    ← گزارش‌های شخصی کاربر (CRUD با توکن کاربر)
│   │   │   └── suggestions/route.ts   ← ثبت پیشنهاد (POST، rate-limit، honeypot)
│   │   ├── auth/                      ← صفحهٔ ورود/ثبت‌نام + کال‌بک OAuth
│   │   ├── layout.tsx                 ← قالب اصلی (RTL، فونت، تم)
│   │   └── page.tsx                   ← صفحهٔ تک‌صفحه‌ای سایت
│   ├── components/
│   │   ├── reports/                   ← تب‌های هفته، فرم گزارش، جزئیات، تقویم جلالی
│   │   ├── my-report/                 ← بخش «ساخت گزارش کار من»
│   │   ├── ui/                        ← کامپوننت‌های shadcn/ui
│   │   └── ...                        ← ناوبری، هیرو، نقشهٔ راه، دستاوردها، فوتر، راهنمای سایت
│   ├── lib/
│   │   ├── supabase-server.ts         ← کلاینت PostgREST + ارسال توکن کاربر (فقط سمت سرور)
│   │   ├── auth-client.ts             ← لایهٔ احراز هویت مرورگر (نشست و نوسازی خودکار)
│   │   ├── journal-db.ts              ← لایهٔ SQLite با node:sqlite
│   │   ├── journal-sync.ts            ← همگام‌سازی خودکار کلاینت (debounce)
│   │   ├── store.ts                   ← state سراسری (Zustand)
│   │   └── seed.ts                    ← دادهٔ نمونهٔ اولیه
│   └── hooks/                         ← هوک‌های کمکی
├── db/custom.db                       ← دیتابیس SQLite اولیه (دادهٔ نمونهٔ ۳۵ گزارش)
├── scripts/
│   ├── supabase-schema.sql            ← ساخت همهٔ جداول + RLS (۶ جدول، idempotent)
│   ├── tighten-rls.sql                ← سخت‌سازی سیاست‌های مالکیت روی پروژهٔ موجود
│   ├── owner-email-rls.sql            ← تابع مالکیت ایمیل‌محور
│   ├── apply-owner-rls.cjs            ← اعمال تابع مالکیت + ثبت ایمیل مالک (env-محور)
│   ├── create-user-reports.cjs        ← ساخت جدول گزارش‌های کاربران (env-محور)
│   ├── create-suggestions.cjs         ← ساخت جدول پیشنهادات (env-محور)
│   ├── restore-snapshot.cjs           ← ترمیم دادهٔ پشتیبان هنگام استارت
│   └── lib/env.cjs                    ← بارگذار سادهٔ .env بدون وابستگی
├── docs/screenshots/                  ← تصاویر پروژه
├── public/fonts/                      ← فونت وزیرمتن
└── .env.example                       ← الگوی متغیرهای محیطی
```

## 🚀 راه‌اندازی سریع

پیش‌نیاز: **Node.js نسخهٔ ۲۲ به بالا** (یا [Bun](https://bun.sh)) — به‌خاطر ماژول داخلی `node:sqlite`.

```bash
# ۱) پروژه را کلون کنید
git clone https://github.com/<username>/coding-journey.git
cd coding-journey

# ۲) متغیرهای محیطی
cp .env.example .env

# ۳) نصب وابستگی‌ها
npm install        # یا: bun install

# ۴) اجرا
npm run dev        # → http://localhost:3000
```

بدون تنظیم Supabase هم سایت کامل اجرا می‌شود (ذخیره‌سازی با SQLite محلی و دادهٔ نمونهٔ `db/custom.db`).

### متغیرهای محیطی

| متغیر | نقش |
|---|---|
| `DATABASE_URL` | مسیر فایل SQLite پشتیبان (`file:./db/custom.db`) |
| `SUPABASE_URL` / `SUPABASE_KEY` | آدرس و کلید publishable پروژهٔ Supabase (فقط سمت سرور) |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_KEY` | همان مقادیر برای لایهٔ احراز هویت مرورگر |
| `SUPABASE_DB_HOST/PORT/USER/PASSWORD` | اتصال مستقیم Pooler برای ثبت‌نام بدون ایمیل و اسکریپت‌های مدیریتی |
| `NEXT_PUBLIC_OWNER_EMAIL` / `JOURNAL_OWNER_EMAIL` | ایمیل مالک سایت (دکمه‌های ویرایش فقط برای او نمایش داده می‌شود) |

## 🗄 اتصال به Supabase (اختیاری — پیشنهادشده)

۱. در [supabase.com/dashboard](https://supabase.com/dashboard) یک پروژه بسازید.
۲. به **SQL Editor** بروید و محتوای `scripts/supabase-schema.sql` را کامل اجرا کنید — هر ۶ جدول، شاخص‌ها و سیاست‌های RLS ساخته می‌شود (idempotent؛ اجرای مجدد بی‌خطر است).
۳. از **Project Settings → API** دو مقدار بردارید: `Project URL` و کلید `Publishable ("anon")`.
۴. از **Project Settings → Database → Connection pooling** آدرس Pooler را بردارید (هاست، نام کاربری و رمز پایگاه داده).
۵. در فایل `.env` همهٔ مقدارهای `SUPABASE_*`، `SUPABASE_DB_*` و ایمیل مالک را جایگزین کنید و برنامه را ری‌استارت کنید.

از این پس هر تغییر روی Supabase ذخیره می‌شود. اگر جداول خالی باشند، در اولین بارگذاری، داده‌های SQLite محلی **به‌صورت خودکار مهاجرت** می‌کنند (one-time migration).

### ثبت‌نام بدون خطای «تعداد درخواست‌ها زیاد است»

ثبت‌نام از مسیر `/api/auth/signup` سمت سرور انجام می‌شود: کاربر مستقیماً به‌صورت «تأییدشده» در جدول `auth.users` ساخته می‌شود، هیچ ایمیلی ارسال نمی‌شود و سقف ارسال ایمیل پلن رایگان Supabase دیگر ثبت‌نام را متوقف نمی‌کند. بعد از ساخت حساب، نشست با همان جریان استاندارد «ورود با رمز» گرفته می‌شود — برای همین متغیرهای `SUPABASE_DB_*` (اتصال Pooler) لازم است.

## 🔐 احراز هویت و مالکیت سایت

فرم احراز هویت روی مسیر `/auth` قرار دارد و شامل تب‌های «ورود» و «ثبت‌نام» است:

- **ثبت‌نام**: نام، نام خانوادگی، ایمیل و رمز عبور + سنجش قدرت رمز عبور
- **ورود**: ایمیل و رمز عبور (پیام‌های خطا به فارسی)
- **ورود با گوگل**: یک‌کلیکی از طریق Supabase Auth
- **بازیابی رمز عبور** و **ارسال دوبارهٔ ایمیل تأیید**

### منطق مالکیت

مالکِ سایت = کاربری که با ایمیلی ثبت‌نام کند که در `.env` به‌عنوان
`NEXT_PUBLIC_OWNER_EMAIL` و `JOURNAL_OWNER_EMAIL` تعریف شده است. فقط همین ایمیل
دکمه‌های ویرایش/حذف/ثبت محتوای اصلی را می‌بیند؛ بقیهٔ کاربران بازدیدکننده هستند و
هرکدام فقط به گزارش‌های شخصی خودشان (جدول `user_reports`) دسترسی دارند.

برای فعال‌کردن دفاع دوم روی خودِ دیتابیس، بعد از تنظیم `.env` این دستور را اجرا کنید:

```bash
node scripts/apply-owner-rls.cjs you@example.com
```

این اسکریپت تابع `current_owner_id()` را روی Supabase به‌روزرسانی می‌کند و ایمیل
مالک را در `journal_settings` ثبت می‌کند؛ بعد از آن سیاست‌های RLS نوشتن را فقط برای
همان کاربر مجاز می‌دانند — یعنی حتی اگر لایهٔ API دور زده شود، دیتابیس اجازهٔ نوشتن
به غیر از مالک نمی‌دهد.

### فعال‌کردن ورود با گوگل

۱. در [Google Cloud Console](https://console.cloud.google.com) یک OAuth Client ID بسازید (نوع: Web application).
۲. در Authorized redirect URIs این دو را اضافه کنید:
   - `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
   - آدرس سایت شما (مثلاً `https://your-site.example.com/auth/callback`)
۳. در پنل Supabase به **Authentication → Providers → Google** بروید و Client ID و Client Secret را ذخیره کنید.
۴. دکمهٔ گوگل در فرم به‌صورت خودکار فعال می‌شود (وضعیتش از `/auth/v1/settings` خوانده می‌شود).

### نکتهٔ امنیتی

کلید publishable Supabase به‌صورت طراحی‌شده عمومی است و در باندل مرورگر قرار می‌گیرد
(برای همین فرم احراز هویت در مرورگر کار می‌کند). امنیت واقعی روی سه ستون بنا شده:

1. **RLS روی همهٔ جداول** — محتوای اصلی: خواندن عمومی، نوشتن فقط مالک؛ گزارش‌های کاربران: فقط مالکِ هر ردیف (`auth.uid() = user_id`)؛ پیشنهادات: فقط INSERT.
2. **انتقال توکن کاربر به PostgREST** — درخواست‌های نوشتنِ API سرور توکن کاربر را به PostgREST منتقل می‌کنند تا `auth.uid()` در سیاست‌های RLS درست کار کند؛ یعنی دفاع دوم دیتابیس واقعاً فعال است.
3. **فیلترهای سمت سرور** — فرم پیشنهادات با rate-limit (۵ درخواست در ۱۵ دقیقه برای هر IP)، فیلد Honeypot و مدل INSERT-only (revoke شدن SELECT/UPDATE/DELETE از نقش‌های عمومی) محافظت می‌شود.

## 📦 ساخت نسخهٔ انتشار

```bash
npm run build
npm start          # → node .next/standalone/server.js
```

## 🧪 اسکریپت‌های مدیریتی

اسکریپت‌های `.cjs` اطلاعات اتصال را فقط از `.env` می‌خوانند (با `scripts/lib/env.cjs`؛
بدون وابستگی اضافه) و idempotent هستند:

```bash
node scripts/create-user-reports.cjs   # ساخت جدول گزارش‌های کاربران + RLS
node scripts/create-suggestions.cjs    # ساخت جدول پیشنهادات + مدل INSERT-only
node scripts/apply-owner-rls.cjs you@example.com   # ثبت ایمیل مالک در دیتابیس
```

## 🗃 جداول

| جدول | نقش |
|---|---|
| `journal_reports` | ۲۱ فیلد هر گزارش روزانهٔ مسیر اصلی |
| `roadmap_stages` | ایستگاه‌های نقشهٔ راه |
| `journal_settings` | تنظیمات (تاریخ لنگر هفته، ایمیل مالک و …) |
| `journal_activity_log` | لاگ رویدادهای همگام‌سازی |
| `user_reports` | گزارش‌های شخصی هر کاربر (RLS شخصی) |
| `suggestions` | پیشنهادهای رسیده از فوتر (فقط INSERT از سمت عمومی) |

## ⬆ آپلود در گیت‌هاب

**روش ۱ — از مرورگر (بدون نصب git):**
۱. در گیت‌هاب مخزن جدید بسازید (New repository).
۲. روی لینک **«uploading an existing file»** کلیک کنید.
۳. همهٔ فایل‌ها و پوشه‌های داخل این پروژه را بکشید و رها کنید (Drag & Drop).
۴. پیام کامیت بنویسید و **Commit changes** بزنید.

**روش ۲ — با خط فرمان:**

```bash
cd coding-journey
git init
git add .
git commit -m "Initial commit: Coding Journey — گزارش کار برنامه‌نویسی"
git branch -M main
git remote add origin https://github.com/<username>/coding-journey.git
git push -u origin main
```

> نکته: فایل `.gitignore` از کامیت‌شدن `node_modules`، `.next` و `.env` جلوگیری می‌کند — لازم نیست نگران حجم یا کلیدها باشید.

## 📄 مجوز

این پروژه تحت مجوز [MIT](LICENSE) منتشر شده است — آزاد برای استفاده، تغییر و توسعه.

---

ساخته‌شده توسط **Mamad Sam Adati** 🎯
