"use server";

import { createId } from "@paralleldrive/cuid2";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { routes } from "@/config/routes";

export type DoctorInput = {
  id?: string;
  name: string;
  code?: string | null;
  short_name?: string | null;
  color: string;
  phone?: string | null;
  active: boolean;
  max_shifts?: number | null;
  min_shifts?: number | null;
  notes?: string | null;
};

function revalidate() {
  revalidatePath(routes.doctors);
  revalidatePath(routes.schedules);
  revalidatePath(routes.dashboard);
}

export async function saveDoctor(input: DoctorInput) {
  const payload = {
    name: input.name.trim(),
    code: input.code?.trim() || null,
    short_name: input.short_name?.trim() || null,
    color: input.color,
    phone: input.phone?.trim() || null,
    active: input.active ? 1 : 0,
    max_shifts: input.max_shifts ?? null,
    min_shifts: input.min_shifts ?? null,
    notes: input.notes?.trim() || null,
  };

  if (input.id) {
    db.prepare(
      `UPDATE doctors SET name=@name, code=@code, short_name=@short_name,
        color=@color, phone=@phone, active=@active, max_shifts=@max_shifts,
        min_shifts=@min_shifts, notes=@notes WHERE id=@id`
    ).run({ ...payload, id: input.id });
    revalidate();
    return { ok: true as const, id: input.id };
  }

  const maxOrder =
    (
      db.prepare("SELECT MAX(sort_order) AS m FROM doctors").get() as {
        m: number | null;
      }
    ).m ?? 0;

  const id = createId();
  db.prepare(
    `INSERT INTO doctors (id, name, code, short_name, color, phone, active, max_shifts, min_shifts, notes, sort_order)
     VALUES (@id, @name, @code, @short_name, @color, @phone, @active, @max_shifts, @min_shifts, @notes, @sort_order)`
  ).run({ ...payload, id, sort_order: maxOrder + 10 });

  revalidate();
  return { ok: true as const, id };
}

export async function deleteDoctor(id: string) {
  db.prepare("DELETE FROM doctors WHERE id = ?").run(id);
  revalidate();
  return { ok: true as const };
}

export async function toggleDoctorActive(id: string, active: boolean) {
  db.prepare("UPDATE doctors SET active = ? WHERE id = ?").run(
    active ? 1 : 0,
    id
  );
  revalidate();
  return { ok: true as const };
}

export async function reorderDoctors(ids: string[]) {
  const stmt = db.prepare("UPDATE doctors SET sort_order = ? WHERE id = ?");
  db.transaction(() => {
    ids.forEach((id, index) => stmt.run((index + 1) * 10, id));
  })();
  revalidate();
  return { ok: true as const };
}
