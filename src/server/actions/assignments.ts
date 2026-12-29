"use server";

import { createId } from "@paralleldrive/cuid2";
import { db } from "@/db";
import type { EditorAssignment } from "@/lib/validate";

function touch(scheduleId: string) {
  db.prepare(
    "UPDATE schedules SET updated_at = datetime('now') WHERE id = ?"
  ).run(scheduleId);
}

export async function addAssignment(input: {
  scheduleId: string;
  date: string;
  shiftId: string;
  doctorId: string;
  note?: string | null;
  color?: string | null;
}) {
  const exists = db
    .prepare(
      "SELECT id FROM assignments WHERE schedule_id=? AND date=? AND shift_id=? AND doctor_id=?"
    )
    .get(input.scheduleId, input.date, input.shiftId, input.doctorId) as
    | { id: string }
    | undefined;

  if (exists) return { ok: true as const, id: exists.id, duplicate: true };

  const slot =
    (
      db
        .prepare(
          "SELECT COUNT(*) AS c FROM assignments WHERE schedule_id=? AND date=? AND shift_id=?"
        )
        .get(input.scheduleId, input.date, input.shiftId) as { c: number }
    ).c ?? 0;

  const id = createId();
  db.prepare(
    `INSERT INTO assignments (id, schedule_id, date, shift_id, doctor_id, note, color, slot)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.scheduleId,
    input.date,
    input.shiftId,
    input.doctorId,
    input.note ?? null,
    input.color ?? null,
    slot
  );

  touch(input.scheduleId);
  return { ok: true as const, id, duplicate: false };
}

export async function moveAssignment(input: {
  scheduleId: string;
  assignmentId: string;
  date: string;
  shiftId: string;
}) {
  const row = db
    .prepare("SELECT * FROM assignments WHERE id = ?")
    .get(input.assignmentId) as { doctor_id: string } | undefined;
  if (!row) return { ok: false as const, error: "Penugasan tidak ditemukan" };

  const clash = db
    .prepare(
      "SELECT id FROM assignments WHERE schedule_id=? AND date=? AND shift_id=? AND doctor_id=? AND id<>?"
    )
    .get(
      input.scheduleId,
      input.date,
      input.shiftId,
      row.doctor_id,
      input.assignmentId
    ) as { id: string } | undefined;

  if (clash) {
    // sudah ada di sel tujuan → cukup hapus yang lama
    db.prepare("DELETE FROM assignments WHERE id = ?").run(input.assignmentId);
  } else {
    db.prepare(
      "UPDATE assignments SET date = ?, shift_id = ? WHERE id = ?"
    ).run(input.date, input.shiftId, input.assignmentId);
  }

  touch(input.scheduleId);
  return { ok: true as const };
}

/** Tukar posisi dua penugasan (drag ke sel yang sudah terisi penuh) */
export async function swapAssignments(input: {
  scheduleId: string;
  aId: string;
  bId: string;
}) {
  const get = db.prepare("SELECT * FROM assignments WHERE id = ?");
  const a = get.get(input.aId) as
    | { date: string; shift_id: string; doctor_id: string }
    | undefined;
  const b = get.get(input.bId) as
    | { date: string; shift_id: string; doctor_id: string }
    | undefined;
  if (!a || !b) return { ok: false as const, error: "Penugasan tidak ditemukan" };

  // tukar tidak boleh membuat satu dokter muncul dua kali di sel yang sama
  const wouldClash = db.prepare(
    `SELECT id FROM assignments
     WHERE schedule_id=? AND date=? AND shift_id=? AND doctor_id=? AND id NOT IN (?, ?)`
  );
  if (
    wouldClash.get(input.scheduleId, b.date, b.shift_id, a.doctor_id, input.aId, input.bId) ||
    wouldClash.get(input.scheduleId, a.date, a.shift_id, b.doctor_id, input.aId, input.bId)
  ) {
    return { ok: false as const, error: "Dokter sudah ada di sel tujuan" };
  }

  db.transaction(() => {
    db.prepare("UPDATE assignments SET date=?, shift_id=? WHERE id=?").run(
      b.date,
      b.shift_id,
      input.aId
    );
    db.prepare("UPDATE assignments SET date=?, shift_id=? WHERE id=?").run(
      a.date,
      a.shift_id,
      input.bId
    );
  })();

  touch(input.scheduleId);
  return { ok: true as const };
}

export async function removeAssignment(scheduleId: string, id: string) {
  db.prepare("DELETE FROM assignments WHERE id = ?").run(id);
  touch(scheduleId);
  return { ok: true as const };
}

export async function updateAssignmentDetail(input: {
  scheduleId: string;
  id: string;
  note?: string | null;
  color?: string | null;
}) {
  db.prepare("UPDATE assignments SET note = ?, color = ? WHERE id = ?").run(
    input.note ?? null,
    input.color ?? null,
    input.id
  );
  touch(input.scheduleId);
  return { ok: true as const };
}

/** Ganti seluruh isi jadwal — dipakai oleh auto-generate & bersihkan */
export async function replaceAssignments(
  scheduleId: string,
  assignments: EditorAssignment[]
) {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO assignments (id, schedule_id, date, shift_id, doctor_id, note, color, slot)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const stored: EditorAssignment[] = [];

  db.transaction(() => {
    db.prepare("DELETE FROM assignments WHERE schedule_id = ?").run(scheduleId);
    assignments.forEach((a, index) => {
      const id = a.id?.startsWith("tmp_") || !a.id ? createId() : a.id;
      insert.run(
        id,
        scheduleId,
        a.date,
        a.shift_id,
        a.doctor_id,
        a.note ?? null,
        a.color ?? null,
        index
      );
      stored.push({ ...a, id });
    });
  })();

  touch(scheduleId);
  // id final dikembalikan supaya state editor tidak menyimpan id sementara
  return { ok: true as const, count: stored.length, assignments: stored };
}

export async function clearAssignments(
  scheduleId: string,
  scope: "all" | "duty" | "leave" = "all"
) {
  if (scope === "all") {
    db.prepare("DELETE FROM assignments WHERE schedule_id = ?").run(scheduleId);
  } else {
    db.prepare(
      `DELETE FROM assignments WHERE schedule_id = ? AND shift_id IN
        (SELECT id FROM shift_types WHERE kind = ?)`
    ).run(scheduleId, scope);
  }
  touch(scheduleId);
  return { ok: true as const };
}

/** Menambahkan banyak penugasan sekaligus (mis. sinkron kolom cuti) */
export async function addAssignmentsBulk(
  scheduleId: string,
  assignments: Array<Omit<EditorAssignment, "id">>
) {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO assignments (id, schedule_id, date, shift_id, doctor_id, note, color, slot)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)`
  );
  const stored: EditorAssignment[] = [];

  db.transaction(() => {
    for (const a of assignments) {
      const id = createId();
      insert.run(
        id,
        scheduleId,
        a.date,
        a.shift_id,
        a.doctor_id,
        a.note ?? null,
        a.color ?? null
      );
      stored.push({ ...a, id });
    }
  })();
  touch(scheduleId);
  return { ok: true as const, count: stored.length, assignments: stored };
}
