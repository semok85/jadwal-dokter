import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { SEED_DOCTORS, SEED_REQUESTS, SEED_SHIFTS } from "./seed-data";

const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = process.env.DATABASE_FILE ?? path.join(DB_DIR, "jadwal.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS doctors (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  code         TEXT,
  short_name   TEXT,
  color        TEXT NOT NULL DEFAULT '#6366F1',
  phone        TEXT,
  active       INTEGER NOT NULL DEFAULT 1,
  max_shifts   INTEGER,
  min_shifts   INTEGER,
  notes        TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS shift_types (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  group_name   TEXT NOT NULL DEFAULT 'Lainnya',
  start_time   TEXT,
  end_time     TEXT,
  bg_color     TEXT NOT NULL DEFAULT '#F1F5F9',
  text_color   TEXT NOT NULL DEFAULT '#0F172A',
  capacity     INTEGER NOT NULL DEFAULT 1,
  kind         TEXT NOT NULL DEFAULT 'duty',
  sort_order   INTEGER NOT NULL DEFAULT 0,
  active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS schedules (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  year         INTEGER NOT NULL,
  month        INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'draft',
  note         TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assignments (
  id           TEXT PRIMARY KEY,
  schedule_id  TEXT NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  date         TEXT NOT NULL,
  shift_id     TEXT NOT NULL REFERENCES shift_types(id) ON DELETE CASCADE,
  doctor_id    TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  note         TEXT,
  color        TEXT,
  slot         INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_assignment_unique
  ON assignments (schedule_id, date, shift_id, doctor_id);
CREATE INDEX IF NOT EXISTS ix_assignment_schedule ON assignments (schedule_id, date);

CREATE TABLE IF NOT EXISTS holidays (
  id           TEXT PRIMARY KEY,
  date         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  is_national  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS doctor_requests (
  id           TEXT PRIMARY KEY,
  doctor_id    TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  year         INTEGER,
  month        INTEGER,
  kind         TEXT NOT NULL,
  scope        TEXT NOT NULL,
  dates        TEXT,
  start_date   TEXT,
  end_date     TEXT,
  weekday      INTEGER,
  shift_groups TEXT,
  severity     TEXT NOT NULL DEFAULT 'hard',
  note         TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_request_doctor ON doctor_requests (doctor_id);

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT
);
`;

function slugId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function seed(db: Database.Database) {
  const insertShift = db.prepare(
    `INSERT OR IGNORE INTO shift_types (id, name, group_name, start_time, end_time, bg_color, text_color, capacity, kind, sort_order, active)
     VALUES (@id, @name, @group_name, @start_time, @end_time, @bg_color, @text_color, @capacity, @kind, @sort_order, 1)`
  );
  const insertDoctor = db.prepare(
    `INSERT OR IGNORE INTO doctors (id, name, code, short_name, color, sort_order)
     VALUES (@id, @name, @code, @short_name, @color, @sort_order)`
  );
  const insertRequest = db.prepare(
    `INSERT OR IGNORE INTO doctor_requests (id, doctor_id, year, month, kind, scope, dates, start_date, end_date, weekday, shift_groups, severity, note)
     VALUES (@id, @doctor_id, @year, @month, @kind, @scope, @dates, @start_date, @end_date, @weekday, @shift_groups, @severity, @note)`
  );

  // Pemeriksaan dan pengisian dilakukan dalam satu transaksi bertipe IMMEDIATE
  // supaya aman ketika beberapa proses (mis. worker build) membuka database
  // secara bersamaan.
  const run = db.transaction(() => {
    const seeded = db
      .prepare("SELECT value FROM app_meta WHERE key = 'seeded'")
      .get() as { value: string } | undefined;
    if (seeded) return;

    SEED_SHIFTS.forEach((s, i) =>
      insertShift.run({ ...s, sort_order: (i + 1) * 10 })
    );

    const doctorIdByShortName = new Map<string, string>();
    SEED_DOCTORS.forEach((d, i) => {
      const id = slugId("doc");
      doctorIdByShortName.set(d.short_name, id);
      insertDoctor.run({
        id,
        name: d.name,
        code: d.code,
        short_name: d.short_name,
        color: d.color,
        sort_order: (i + 1) * 10,
      });
    });

    for (const r of SEED_REQUESTS) {
      const doctorId = doctorIdByShortName.get(r.short_name);
      if (!doctorId) continue;
      insertRequest.run({
        id: slugId("req"),
        doctor_id: doctorId,
        year: r.year,
        month: r.month,
        kind: r.kind,
        scope: r.scope,
        dates: r.dates ? JSON.stringify(r.dates) : null,
        start_date: r.start_date ?? null,
        end_date: r.end_date ?? null,
        weekday: r.weekday ?? null,
        shift_groups: r.shift_groups ? JSON.stringify(r.shift_groups) : null,
        severity: r.severity,
        note: r.note,
      });
    }

    db.prepare(
      "INSERT OR IGNORE INTO app_meta (key, value) VALUES ('seeded', '1')"
    ).run();
  });

  try {
    run.immediate();
  } catch (error) {
    // proses lain sedang/sudah mengisi data awal — abaikan
    if (process.env.NODE_ENV === "development") console.warn("seed:", error);
  }
}

function createConnection() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  const db = new Database(DB_FILE);
  // busy_timeout harus lebih dulu: saat build, beberapa proses membuka
  // database secara bersamaan dan perlu menunggu, bukan langsung gagal.
  db.pragma("busy_timeout = 10000");
  db.pragma("foreign_keys = ON");
  try {
    db.pragma("journal_mode = WAL");
  } catch {
    // proses lain sedang memegang kunci; mode journal bawaan tetap berfungsi
  }
  db.exec(SCHEMA);
  seed(db);
  return db;
}

// Next.js dev-server melakukan hot reload; simpan koneksi di globalThis
// supaya tidak membuka file database berkali-kali.
const globalForDb = globalThis as unknown as {
  __jadwalDb?: Database.Database;
};

export const db = globalForDb.__jadwalDb ?? createConnection();
if (process.env.NODE_ENV !== "production") globalForDb.__jadwalDb = db;

export { DB_FILE };
