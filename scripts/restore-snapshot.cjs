/**
 * ترمیم هوشمند پایگاه دادهٔ پشتیبان هنگام استارت سرور.
 *
 * اگر فایل دادهٔ محلی (journal.db) کم گزارش‌تر از اسنپ‌شات همراه بسته باشد —
 * مثلاً به‌خاطر یک پوشِ اشتباه یا ریست شدن فضای داده — نسخهٔ کامل‌تر جایگزین
 * می‌شود؛ در غیر این صورت دادهٔ موجود (که معمولاً تازه‌تر است) دست‌نخورده می‌ماند.
 */
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");

const dataDir = process.env.JOURNAL_DATA_DIR || "/data";
const livePath = path.join(dataDir, "journal.db");
const snapshotPath = path.join(__dirname, "custom.db");

function readCounts(file) {
  try {
    /* readOnly تا اگر فایل نبود، فایل خالی ساخته نشود */
    const db = new DatabaseSync(file, { readOnly: true });
    const row = db.prepare('SELECT "reports", "stages" FROM "JournalData" WHERE id = 1').get();
    db.close();
    if (!row) return { reports: 0, stages: 0 };
    const reports = JSON.parse(row.reports);
    const stages = JSON.parse(row.stages);
    return { reports: Array.isArray(reports) ? reports.length : 0, stages: Array.isArray(stages) ? stages.length : 0 };
  } catch {
    return { reports: 0, stages: 0 };
  }
}

const snapshot = readCounts(snapshotPath);
const live = readCounts(livePath);
const snapshotTotal = snapshot.reports + snapshot.stages;
const liveTotal = live.reports + live.stages;

if (snapshotTotal > liveTotal) {
  fs.copyFileSync(snapshotPath, livePath);
  console.log(
    `[restore] snapshot applied: ${snapshot.reports} reports + ${snapshot.stages} stages → journal.db (was ${live.reports} + ${live.stages})`
  );
} else {
  console.log(
    `[restore] keep existing journal.db (${live.reports} + ${live.stages} ≥ snapshot ${snapshot.reports} + ${snapshot.stages})`
  );
}
