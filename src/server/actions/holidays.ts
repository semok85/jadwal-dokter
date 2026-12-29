"use server";

import { createId } from "@paralleldrive/cuid2";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { routes } from "@/config/routes";

export async function saveHoliday(input: {
  id?: string;
  date: string;
  name: string;
  is_national: boolean;
}) {
  if (input.id) {
    db.prepare(
      "UPDATE holidays SET date = ?, name = ?, is_national = ? WHERE id = ?"
    ).run(input.date, input.name.trim(), input.is_national ? 1 : 0, input.id);
  } else {
    db.prepare(
      `INSERT INTO holidays (id, date, name, is_national) VALUES (?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET name = excluded.name, is_national = excluded.is_national`
    ).run(createId(), input.date, input.name.trim(), input.is_national ? 1 : 0);
  }
  revalidatePath(routes.holidays);
  revalidatePath(routes.schedules);
  return { ok: true as const };
}

export async function deleteHoliday(id: string) {
  db.prepare("DELETE FROM holidays WHERE id = ?").run(id);
  revalidatePath(routes.holidays);
  revalidatePath(routes.schedules);
  return { ok: true as const };
}

export async function importHolidays(
  rows: Array<{ date: string; name: string }>
) {
  const insert = db.prepare(
    `INSERT INTO holidays (id, date, name, is_national) VALUES (?, ?, ?, 1)
     ON CONFLICT(date) DO UPDATE SET name = excluded.name`
  );
  db.transaction(() => {
    for (const row of rows) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
      insert.run(createId(), row.date, row.name.trim() || "Hari Libur");
    }
  })();
  revalidatePath(routes.holidays);
  return { ok: true as const, count: rows.length };
}
