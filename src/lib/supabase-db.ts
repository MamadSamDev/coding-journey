/**
 * اتصال مستقیم به PostgreSQL سوپابیس (از مسیر Pooler) — فقط سمت سرور.
 *
 * چرا این لایه وجود دارد؟
 *   ثبت‌نام مستقیم روی GoTrue (Supabase Auth) در پلن رایگان برای هر ثبت‌نام
 *   یک ایمیل تأیید می‌فرستد و سقف ارسال ایمیل بسیار پایین است (چند ایمیل در
 *   ساعت) → کاربر واقعی با خطای «تعداد درخواست‌ها زیاد است» روبه‌رو می‌شود.
 *
 *   راه‌حل: کاربر مستقیماً در `auth.users` ساخته می‌شود با `email_confirmed_at`
 *   پرشده؛ یعنی حساب همان لحظه تأییدشده است، هیچ ایمیلی ارسال نمی‌شود و
 *   محدودیت نرخ ایمیل عملاً از میان برمی‌دارد. سپس نشست با همان جریان استاندارد
 *   «ورود با رمز» (grant_type=password) که سقف آزادتری دارد گرفته می‌شود.
 *
 * امنیت:
 *   - این ماژول هرگز وارد باندل مرورگر نمی‌شود (فقط import در مسیرهای API).
 *   - رمز پایگاه داده فقط از متغیرهای محیطی سمت سرور خوانده می‌شود.
 */

import { Pool, type PoolClient } from "pg";

const DB_HOST = process.env.SUPABASE_DB_HOST ?? "";
const DB_PORT = Number(process.env.SUPABASE_DB_PORT ?? "5432");
const DB_USER = process.env.SUPABASE_DB_USER ?? "";
const DB_PASSWORD = process.env.SUPABASE_DB_PASSWORD ?? "";

/** آیا اتصال مستقیم دیتابیس تنظیم شده است؟ */
export const dbAuthEnabled = Boolean(DB_HOST && DB_USER && DB_PASSWORD);

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: "postgres",
      ssl: { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on("error", (err) => console.error("[supabase-db] pool error:", err.message));
  }
  return pool;
}

/** اجرای یک تابع با یک اتصال از استخر — خطای اتصال با کد «unreachable» مشخص می‌شود */
async function withClient<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  let client: PoolClient;
  try {
    client = await getPool().connect();
  } catch (error) {
    throw new DbError("اتصال به پایگاه داده برقرار نشد.", "unreachable", error);
  }
  try {
    return await fn(client);
  } catch (error) {
    if (error instanceof DbError) throw error;
    throw new DbError("عملیات پایگاه داده ناموفق بود.", "query", error);
  } finally {
    client.release();
  }
}

export class DbError extends Error {
  code: "unreachable" | "query";
  constructor(message: string, code: "unreachable" | "query", cause?: unknown) {
    super(message);
    this.name = "DbError";
    this.code = code;
    this.cause = cause;
  }
}

/* ---------------------------------------------------------------
 * ساخت کاربر تأییدشده در auth.users — بدون ارسال ایمیل
 * --------------------------------------------------------------- */

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type CreateUserResult = "created" | "reconfirmed" | "exists_confirmed";

const INSTANCE_ID = "00000000-0000-0000-0000-000000000000";

export async function createConfirmedUser(input: CreateUserInput): Promise<CreateUserResult> {
  const email = input.email.trim().toLowerCase();
  const names = JSON.stringify({
    first_name: input.firstName.trim(),
    last_name: input.lastName.trim(),
  });

  return withClient(async (c) => {
    const existing = await c.query(
      `SELECT id::text, email_confirmed_at FROM auth.users WHERE lower(email) = $1 LIMIT 1`,
      [email]
    );

    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.email_confirmed_at) return "exists_confirmed";

      /* حساب نیمه‌تمام از تلاش‌های قبلی (هرگز تأیید نشده) → همان حساب را با
         رمز و نامِ تازهٔ کاربر تأیید می‌کنیم؛ چون ایمیلی هرگز تأیید نشده،
         این حساب هنوز متعلق به هیچ‌کس نیست و خطای امنیتی ایجاد نمی‌کند. */
      const uid = row.id as string;
      await c.query(
        `UPDATE auth.users SET
           encrypted_password = crypt($2, gen_salt('bf', 10)),
           email_confirmed_at = now(),
           confirmation_token = '', confirmation_sent_at = now(),
           raw_user_meta_data = $3::jsonb,
           updated_at = now()
         WHERE id = $1::uuid`,
        [uid, input.password, names]
      );
      await ensureEmailIdentity(c, uid, email);
      return "reconfirmed";
    }

    /* کاربر تازه — شناسه را خودمان می‌سازیم و ستون‌های توکنی را با
       رشتهٔ خالی پر می‌کنیم (GoTrue هنگام خواندن، NULL را نمی‌پذیرد).
       «phone» باید NULL باشد نه '' — چون ایندکس یکتای users_phone_key
       مقادیر تکراریِ non-NULL را رد می‌کند و فقط اولین ثبت‌نام موفق می‌شد؛
       چند مقدار NULL در ایندکس یکتا مجاز است و با GoTrue هم هم‌خوان است. */
    const uid = (await c.query(`SELECT gen_random_uuid()::text AS id`)).rows[0].id as string;

    await c.query(
      `INSERT INTO auth.users
        (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
         raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
         confirmation_token, confirmation_sent_at, recovery_token, recovery_sent_at,
         email_change_token_new, email_change, email_change_token_current, email_change_confirm_status,
         phone, phone_change, phone_change_token, reauthentication_token)
       VALUES
        ($1, $2::uuid, 'authenticated', 'authenticated', $3::varchar, crypt($4, gen_salt('bf', 10)), now(),
         $5::jsonb, $6::jsonb, now(), now(),
         '', now(), '', now(),
         '', '', '', 0,
         NULL, '', '', '')
       RETURNING id::text`,
      [
        INSTANCE_ID,
        uid,
        email,
        input.password,
        JSON.stringify({ provider: "email", providers: ["email"] }),
        names,
      ]
    );

    await ensureEmailIdentity(c, uid, email);
    return "created";
  });
}

/** ردیف identities برای ورودِ ایمیل — مثل کاری که خود GoTrue هنگام ثبت‌نام می‌کند */
async function ensureEmailIdentity(c: PoolClient, uid: string, email: string): Promise<void> {
  await c.query(
    `INSERT INTO auth.identities
       (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
     VALUES (gen_random_uuid(), $1::uuid, $1::text,
             jsonb_build_object('sub', $1::text, 'email', $2::text, 'email_verified', true),
             'email', now(), now(), now())
     ON CONFLICT (provider_id, provider) DO UPDATE SET
       identity_data = jsonb_build_object('sub', $1::text, 'email', $2::text, 'email_verified', true),
       updated_at = now()`,
    [uid, email]
  );
}
