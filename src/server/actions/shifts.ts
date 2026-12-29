"use server";

import { createId } from "@paralleldrive/cuid2";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { routes } from "@/config/routes";

export type ShiftInput = {
  id?: string;
  name: string;
  group_name: string;
  start_time?: string | null;
  end_time?: string | null;
  bg_color: string;
  text_color: string;
  capacity: number;
  kind: "duty" | "leave";
  active: boolean;
};

function revalidate() {
  revalidatePath(routes.shifts);
  revalidatePath(routes.schedules);
  revalidatePath(routes.dashboard);
}

export async function saveShift(input: ShiftInput) {
  const payload = {
    name: input.name.trim(),
    group_name: input.group_name.trim() || "Lainnya",
    start_time: input.start_time?.trim() || null,
    end_time: input.end_time?.trim() || null,
    bg_color: input.bg_color,
    text_color: input.text_color,
    capacity: Math.max(1, Number(input.capacity) || 1),
    kind: input.kind,
    active: input.active ? 1 : 0,
  };

  if (input.id) {
    db.prepare(
      `UPDATE shift_types SET name=@name, group_name=@group_name, start_time=@start_time,
        end_time=@end_time, bg_color=@bg_color, text_color=@text_color, capacity=@capacity,
        kind=@kind, active=@active WHERE id=@id`
    ).run({ ...payload, id: input.id });
    revalidate();
    return { ok: true as const, id: input.id };
  }

  const maxOrder =
    (
      db.prepare("SELECT MAX(sort_order) AS m FROM shift_types").get() as {
        m: number | null;
      }
    ).m ?? 0;

  const id = createId();
  db.prepare(
    `INSERT INTO shift_types (id, name, group_name, start_time, end_time, bg_color, text_color, capacity, kind, sort_order, active)
     VALUES (@id, @name, @group_name, @start_time, @end_time, @bg_color, @text_color, @capacity, @kind, @sort_order, @active)`
  ).run({ ...payload, id, sort_order: maxOrder + 10 });

  revalidate();
  return { ok: true as const, id };
}

export async function deleteShift(id: string) {
  db.prepare("DELETE FROM shift_types WHERE id = ?").run(id);
  revalidate();
  return { ok: true as const };
}

/** Ubah warna latar sesi secara cepat dari halaman jadwal */
export async function updateShiftColor(
  id: string,
  bg_color: string,
  text_color: string
) {
  db.prepare(
    "UPDATE shift_types SET bg_color = ?, text_color = ? WHERE id = ?"
  ).run(bg_color, text_color, id);
  revalidate();
  return { ok: true as const };
}

export async function reorderShifts(ids: string[]) {
  const stmt = db.prepare("UPDATE shift_types SET sort_order = ? WHERE id = ?");
  db.transaction(() => {
    ids.forEach((id, index) => stmt.run((index + 1) * 10, id));
  })();
  revalidate();
  return { ok: true as const };
}
