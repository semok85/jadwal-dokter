"use server";

import { createId } from "@paralleldrive/cuid2";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { routes } from "@/config/routes";
import type { RequestKind, RequestScope } from "@/db/types";

export type RequestInput = {
  id?: string;
  doctor_id: string;
  /** null = berlaku permanen setiap bulan */
  year: number | null;
  month: number | null;
  kind: RequestKind;
  scope: RequestScope;
  /** untuk scope "dates": daftar tanggal (angka 1-31) */
  dates?: number[];
  start_date?: string | null;
  end_date?: string | null;
  weekday?: number | null;
  shift_groups?: string[];
  severity: "hard" | "soft";
  note?: string | null;
};

function revalidate() {
  revalidatePath(routes.requests);
  revalidatePath(routes.schedules);
  revalidatePath(routes.dashboard);
}

export async function saveRequest(input: RequestInput) {
  const payload = {
    doctor_id: input.doctor_id,
    year: input.year,
    month: input.month,
    kind: input.kind,
    scope: input.scope,
    dates:
      input.scope === "dates" && input.dates?.length
        ? JSON.stringify(input.dates)
        : null,
    start_date: input.scope === "range" ? (input.start_date ?? null) : null,
    end_date: input.scope === "range" ? (input.end_date ?? null) : null,
    weekday: input.scope === "weekday" ? (input.weekday ?? null) : null,
    shift_groups: input.shift_groups?.length
      ? JSON.stringify(input.shift_groups)
      : null,
    severity: input.severity,
    note: input.note?.trim() || null,
  };

  if (input.id) {
    db.prepare(
      `UPDATE doctor_requests SET doctor_id=@doctor_id, year=@year, month=@month,
        kind=@kind, scope=@scope, dates=@dates, start_date=@start_date, end_date=@end_date,
        weekday=@weekday, shift_groups=@shift_groups, severity=@severity, note=@note
       WHERE id=@id`
    ).run({ ...payload, id: input.id });
    revalidate();
    return { ok: true as const, id: input.id };
  }

  const id = createId();
  db.prepare(
    `INSERT INTO doctor_requests (id, doctor_id, year, month, kind, scope, dates, start_date, end_date, weekday, shift_groups, severity, note)
     VALUES (@id, @doctor_id, @year, @month, @kind, @scope, @dates, @start_date, @end_date, @weekday, @shift_groups, @severity, @note)`
  ).run({ ...payload, id });

  revalidate();
  return { ok: true as const, id };
}

export async function deleteRequest(id: string) {
  db.prepare("DELETE FROM doctor_requests WHERE id = ?").run(id);
  revalidate();
  return { ok: true as const };
}

/** Salin semua permintaan satu bulan ke bulan lain */
export async function copyRequestsToMonth(
  from: { year: number; month: number },
  to: { year: number; month: number }
) {
  const rows = db
    .prepare(
      "SELECT * FROM doctor_requests WHERE year = ? AND month = ?"
    )
    .all(from.year, from.month) as Array<Record<string, unknown>>;

  const insert = db.prepare(
    `INSERT INTO doctor_requests (id, doctor_id, year, month, kind, scope, dates, start_date, end_date, weekday, shift_groups, severity, note)
     VALUES (@id, @doctor_id, @year, @month, @kind, @scope, @dates, @start_date, @end_date, @weekday, @shift_groups, @severity, @note)`
  );

  const shiftDate = (iso: string | null) => {
    if (!iso) return null;
    const day = iso.slice(8, 10);
    const lastDay = new Date(to.year, to.month, 0).getDate();
    const clamped = Math.min(Number(day), lastDay);
    return `${to.year}-${String(to.month).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
  };

  db.transaction(() => {
    for (const row of rows) {
      insert.run({
        ...row,
        id: createId(),
        year: to.year,
        month: to.month,
        start_date: shiftDate(row.start_date as string | null),
        end_date: shiftDate(row.end_date as string | null),
      });
    }
  })();

  revalidate();
  return { ok: true as const, count: rows.length };
}

export async function deleteRequestsForMonth(year: number, month: number) {
  const info = db
    .prepare("DELETE FROM doctor_requests WHERE year = ? AND month = ?")
    .run(year, month);
  revalidate();
  return { ok: true as const, count: info.changes };
}
