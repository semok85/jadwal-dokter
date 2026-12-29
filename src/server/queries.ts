import { db } from "@/db";
import type {
  Assignment,
  Doctor,
  DoctorRequest,
  Holiday,
  Schedule,
  ShiftType,
} from "@/db/types";

export function getDoctors(includeInactive = true): Doctor[] {
  return db
    .prepare(
      `SELECT * FROM doctors ${includeInactive ? "" : "WHERE active = 1"}
       ORDER BY sort_order ASC, name ASC`
    )
    .all() as Doctor[];
}

export function getDoctor(id: string): Doctor | undefined {
  return db.prepare("SELECT * FROM doctors WHERE id = ?").get(id) as
    | Doctor
    | undefined;
}

export function getShifts(includeInactive = true): ShiftType[] {
  return db
    .prepare(
      `SELECT * FROM shift_types ${includeInactive ? "" : "WHERE active = 1"}
       ORDER BY sort_order ASC`
    )
    .all() as ShiftType[];
}

export function getSchedules(): Schedule[] {
  return db
    .prepare("SELECT * FROM schedules ORDER BY year DESC, month DESC")
    .all() as Schedule[];
}

export function getSchedule(id: string): Schedule | undefined {
  return db.prepare("SELECT * FROM schedules WHERE id = ?").get(id) as
    | Schedule
    | undefined;
}

export function getAssignments(scheduleId: string): Assignment[] {
  return db
    .prepare(
      "SELECT * FROM assignments WHERE schedule_id = ? ORDER BY date ASC, slot ASC"
    )
    .all(scheduleId) as Assignment[];
}

/**
 * Assignment bulan sebelum & sesudah bulan yang sedang dibuka, dari jadwal
 * mana pun. Dipakai editor sebagai konteks agar pemeriksaan istirahat dan
 * hari jaga beruntun tidak terputus di pergantian bulan.
 */
export function getNeighborAssignments(
  year: number,
  month: number
): Assignment[] {
  const prev =
    month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const next =
    month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  const prefix = (y: number, m: number) =>
    `${y}-${String(m).padStart(2, "0")}-%`;

  return db
    .prepare(
      `SELECT * FROM assignments
       WHERE date LIKE ? OR date LIKE ?
       ORDER BY date ASC, slot ASC`
    )
    .all(
      prefix(prev.year, prev.month),
      prefix(next.year, next.month)
    ) as Assignment[];
}

export function getRequests(filter?: {
  doctorId?: string;
  year?: number;
  month?: number;
  /** sertakan aturan permanen (year/month NULL) */
  includePermanent?: boolean;
}): DoctorRequest[] {
  const clauses: string[] = [];
  const params: Record<string, unknown> = {};

  if (filter?.doctorId) {
    clauses.push("doctor_id = @doctorId");
    params.doctorId = filter.doctorId;
  }

  if (filter?.year != null && filter?.month != null) {
    if (filter.includePermanent === false) {
      clauses.push("(year = @year AND month = @month)");
    } else {
      clauses.push(
        "((year = @year AND month = @month) OR (year IS NULL AND month IS NULL))"
      );
    }
    params.year = filter.year;
    params.month = filter.month;
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  return db
    .prepare(`SELECT * FROM doctor_requests ${where} ORDER BY created_at DESC`)
    .all(params) as DoctorRequest[];
}

export function getHolidays(year?: number): Holiday[] {
  if (year == null) {
    return db
      .prepare("SELECT * FROM holidays ORDER BY date ASC")
      .all() as Holiday[];
  }
  return db
    .prepare("SELECT * FROM holidays WHERE date LIKE ? ORDER BY date ASC")
    .all(`${year}-%`) as Holiday[];
}

export function getAssignmentCountBySchedule(): Record<string, number> {
  const rows = db
    .prepare(
      `SELECT a.schedule_id AS id, COUNT(*) AS c
       FROM assignments a
       JOIN shift_types s ON s.id = a.shift_id AND s.kind = 'duty'
       GROUP BY a.schedule_id`
    )
    .all() as Array<{ id: string; c: number }>;
  return Object.fromEntries(rows.map((r) => [r.id, r.c]));
}

export function getDashboardSummary() {
  const doctorCount = (
    db.prepare("SELECT COUNT(*) AS c FROM doctors WHERE active = 1").get() as {
      c: number;
    }
  ).c;
  const shiftCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS c FROM shift_types WHERE active = 1 AND kind = 'duty'"
      )
      .get() as { c: number }
  ).c;
  const scheduleCount = (
    db.prepare("SELECT COUNT(*) AS c FROM schedules").get() as { c: number }
  ).c;
  const requestCount = (
    db.prepare("SELECT COUNT(*) AS c FROM doctor_requests").get() as {
      c: number;
    }
  ).c;

  const latest = db
    .prepare("SELECT * FROM schedules ORDER BY updated_at DESC LIMIT 5")
    .all() as Schedule[];

  const assignmentCounts = db
    .prepare(
      `SELECT schedule_id, COUNT(*) AS c FROM assignments GROUP BY schedule_id`
    )
    .all() as Array<{ schedule_id: string; c: number }>;

  return {
    doctorCount,
    shiftCount,
    scheduleCount,
    requestCount,
    latest,
    assignmentCountBySchedule: new Map(
      assignmentCounts.map((r) => [r.schedule_id, r.c])
    ),
  };
}
