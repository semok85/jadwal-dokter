"use server";

import { createId } from "@paralleldrive/cuid2";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { routes } from "@/config/routes";
import { formatMonthLabel } from "@/lib/date";
import type { Assignment, Schedule } from "@/db/types";

export type ScheduleInput = {
  id?: string;
  title?: string;
  year: number;
  month: number;
  status?: "draft" | "published";
  note?: string | null;
  /** salin penugasan dari jadwal lain */
  copyFromScheduleId?: string | null;
};

function touch(id: string) {
  db.prepare("UPDATE schedules SET updated_at = datetime('now') WHERE id = ?").run(
    id
  );
}

export async function createSchedule(input: ScheduleInput) {
  const id = createId();
  const title =
    input.title?.trim() ||
    `Jadwal Jaga ${formatMonthLabel(input.year, input.month)}`;

  db.prepare(
    `INSERT INTO schedules (id, title, year, month, status, note)
     VALUES (@id, @title, @year, @month, @status, @note)`
  ).run({
    id,
    title,
    year: input.year,
    month: input.month,
    status: input.status ?? "draft",
    note: input.note?.trim() || null,
  });

  if (input.copyFromScheduleId) {
    copyAssignmentsInternal(input.copyFromScheduleId, id, input.year, input.month);
  }

  revalidatePath(routes.schedules);
  revalidatePath(routes.dashboard);
  return { ok: true as const, id };
}

export async function updateSchedule(input: ScheduleInput & { id: string }) {
  db.prepare(
    `UPDATE schedules SET title=@title, year=@year, month=@month,
      status=@status, note=@note, updated_at=datetime('now') WHERE id=@id`
  ).run({
    id: input.id,
    title:
      input.title?.trim() ||
      `Jadwal Jaga ${formatMonthLabel(input.year, input.month)}`,
    year: input.year,
    month: input.month,
    status: input.status ?? "draft",
    note: input.note?.trim() || null,
  });

  revalidatePath(routes.schedules);
  revalidatePath(routes.schedule(input.id));
  return { ok: true as const };
}

export async function deleteSchedule(id: string) {
  db.prepare("DELETE FROM schedules WHERE id = ?").run(id);
  revalidatePath(routes.schedules);
  revalidatePath(routes.dashboard);
  return { ok: true as const };
}

/**
 * Menyalin penugasan antar bulan dengan menyelaraskan tanggal:
 * tanggal ke-N bulan sumber menjadi tanggal ke-N bulan tujuan.
 */
function copyAssignmentsInternal(
  sourceId: string,
  targetId: string,
  targetYear: number,
  targetMonth: number
) {
  const source = db.prepare("SELECT * FROM schedules WHERE id = ?").get(sourceId) as
    | Schedule
    | undefined;
  if (!source) return 0;

  const rows = db
    .prepare("SELECT * FROM assignments WHERE schedule_id = ?")
    .all(sourceId) as Assignment[];

  const lastDay = new Date(targetYear, targetMonth, 0).getDate();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO assignments (id, schedule_id, date, shift_id, doctor_id, note, color, slot)
     VALUES (@id, @schedule_id, @date, @shift_id, @doctor_id, @note, @color, @slot)`
  );

  let count = 0;
  db.transaction(() => {
    for (const row of rows) {
      const day = Number(row.date.slice(8, 10));
      if (day > lastDay) continue;
      insert.run({
        id: createId(),
        schedule_id: targetId,
        date: `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        shift_id: row.shift_id,
        doctor_id: row.doctor_id,
        note: row.note,
        color: row.color,
        slot: row.slot,
      });
      count += 1;
    }
  })();

  return count;
}

export async function duplicateSchedule(
  sourceId: string,
  target: { year: number; month: number; title?: string }
) {
  const id = createId();
  const title =
    target.title?.trim() ||
    `Jadwal Jaga ${formatMonthLabel(target.year, target.month)}`;

  db.prepare(
    `INSERT INTO schedules (id, title, year, month, status) VALUES (?, ?, ?, ?, 'draft')`
  ).run(id, title, target.year, target.month);

  copyAssignmentsInternal(sourceId, id, target.year, target.month);

  revalidatePath(routes.schedules);
  return { ok: true as const, id };
}

export async function copyAssignmentsFrom(
  sourceId: string,
  targetId: string
) {
  const target = db.prepare("SELECT * FROM schedules WHERE id = ?").get(targetId) as
    | Schedule
    | undefined;
  if (!target) return { ok: false as const, error: "Jadwal tujuan tidak ditemukan" };

  const count = copyAssignmentsInternal(
    sourceId,
    targetId,
    target.year,
    target.month
  );
  touch(targetId);
  revalidatePath(routes.schedule(targetId));
  return { ok: true as const, count };
}

export async function setScheduleStatus(
  id: string,
  status: "draft" | "published"
) {
  db.prepare(
    "UPDATE schedules SET status = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(status, id);
  revalidatePath(routes.schedules);
  revalidatePath(routes.schedule(id));
  return { ok: true as const };
}
