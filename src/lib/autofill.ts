import type { Doctor, DoctorRequestParsed, ShiftType } from "@/db/types";
import { checkAssignment } from "@/lib/constraints";
import { addDays, MonthDay } from "@/lib/date";
import type { EditorAssignment } from "@/lib/validate";

export type AutoFillOptions = {
  /** pertahankan jadwal yang sudah terisi */
  keepExisting: boolean;
  /** hindari jaga malam lalu besok jaga lagi non-malam */
  avoidNightToMorning: boolean;
  /** hindari jaga di dua hari berturut-turut */
  avoidBackToBack: boolean;
  /** patuhi permintaan bersifat "soft" juga */
  respectSoftRequests: boolean;
  /** hanya isi tanggal-tanggal ini (kosong = semua) */
  onlyDates?: string[];
};

export const DEFAULT_AUTOFILL_OPTIONS: AutoFillOptions = {
  keepExisting: true,
  avoidNightToMorning: true,
  avoidBackToBack: false,
  respectSoftRequests: true,
};

export type AutoFillResult = {
  assignments: EditorAssignment[];
  added: number;
  unfilled: Array<{ date: string; shiftId: string; shiftName: string }>;
};

const NIGHT_GROUP = "Malam";

function tempId() {
  return `tmp_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Penyusun jadwal otomatis.
 *
 * Strategi: greedy per tanggal → per sesi. Kandidat disaring oleh aturan
 * permintaan dokter (hard constraint), lalu diurutkan berdasarkan beban
 * paling ringan supaya pembagian shift merata.
 */
export function autoFill({
  days,
  shifts,
  doctors,
  assignments,
  contextAssignments = [],
  requestsByDoctor,
  options,
}: {
  days: MonthDay[];
  shifts: ShiftType[];
  doctors: Doctor[];
  assignments: EditorAssignment[];
  /**
   * Assignment bulan tetangga; dipakai supaya tanggal 1 tahu apa yang terjadi
   * di hari terakhir bulan sebelumnya. Tidak pernah ikut disimpan.
   */
  contextAssignments?: EditorAssignment[];
  requestsByDoctor: Map<string, DoctorRequestParsed[]>;
  options: AutoFillOptions;
}): AutoFillResult {
  const dutyShifts = shifts
    .filter((s) => s.kind === "duty" && s.active)
    .sort((a, b) => a.sort_order - b.sort_order);
  const leaveShiftIds = new Set(
    shifts.filter((s) => s.kind === "leave").map((s) => s.id)
  );
  const activeDoctors = doctors.filter((d) => d.active);
  const shiftById = new Map(shifts.map((s) => [s.id, s]));

  const targetDates = options.onlyDates?.length
    ? new Set(options.onlyDates)
    : null;

  // mulai dari jadwal yang ada (atau kosongkan sesi jaga bila keepExisting=false)
  let working: EditorAssignment[] = assignments.filter((a) => {
    if (leaveShiftIds.has(a.shift_id)) return true; // kolom cuti selalu dipertahankan
    if (options.keepExisting) return true;
    if (targetDates && !targetDates.has(a.date)) return true;
    return false;
  });

  // hitung beban awal
  const totalByDoctor = new Map<string, number>();
  const groupByDoctor = new Map<string, Map<string, number>>();
  const weekendByDoctor = new Map<string, number>();
  const dayByDate = new Map(days.map((d) => [d.date, d]));

  const bump = (doctorId: string, shift: ShiftType, date: string) => {
    totalByDoctor.set(doctorId, (totalByDoctor.get(doctorId) ?? 0) + 1);
    const groups = groupByDoctor.get(doctorId) ?? new Map<string, number>();
    groups.set(shift.group_name, (groups.get(shift.group_name) ?? 0) + 1);
    groupByDoctor.set(doctorId, groups);
    if (dayByDate.get(date)?.isWeekend) {
      weekendByDoctor.set(doctorId, (weekendByDoctor.get(doctorId) ?? 0) + 1);
    }
  };

  for (const a of working) {
    const shift = shiftById.get(a.shift_id);
    if (shift?.kind === "duty") bump(a.doctor_id, shift, a.date);
  }

  const keyOf = (date: string, shiftId: string) => `${date}|${shiftId}`;
  const cellCount = new Map<string, number>();
  const doctorsOnDate = new Map<string, Set<string>>();
  const groupsOnDate = new Map<string, Map<string, string[]>>(); // date -> group -> doctorIds

  const monthDates = new Set(days.map((d) => d.date));
  const outsideContext = contextAssignments.filter(
    (a) => !monthDates.has(a.date)
  );

  for (const a of working) {
    cellCount.set(
      keyOf(a.date, a.shift_id),
      (cellCount.get(keyOf(a.date, a.shift_id)) ?? 0) + 1
    );
  }

  for (const a of [...working, ...outsideContext]) {
    const shift = shiftById.get(a.shift_id);
    if (shift?.kind === "duty") {
      const set = doctorsOnDate.get(a.date) ?? new Set<string>();
      set.add(a.doctor_id);
      doctorsOnDate.set(a.date, set);
      const gmap = groupsOnDate.get(a.date) ?? new Map<string, string[]>();
      gmap.set(shift.group_name, [
        ...(gmap.get(shift.group_name) ?? []),
        a.doctor_id,
      ]);
      groupsOnDate.set(a.date, gmap);
    }
  }

  const leaveOnDate = new Map<string, Set<string>>();
  for (const a of [...working, ...outsideContext]) {
    if (!leaveShiftIds.has(a.shift_id)) continue;
    const set = leaveOnDate.get(a.date) ?? new Set<string>();
    set.add(a.doctor_id);
    leaveOnDate.set(a.date, set);
  }

  const unfilled: AutoFillResult["unfilled"] = [];
  let added = 0;

  for (const day of days) {
    if (targetDates && !targetDates.has(day.date)) continue;

    const prevDate = addDays(day.date, -1);
    const prevGroups = groupsOnDate.get(prevDate);
    const nightYesterday = new Set(prevGroups?.get("Malam") ?? []);
    const workedYesterday = doctorsOnDate.get(prevDate) ?? new Set<string>();

    for (const shift of dutyShifts) {
      const key = keyOf(day.date, shift.id);
      let filled = cellCount.get(key) ?? 0;

      while (filled < shift.capacity) {
        const takenToday =
          doctorsOnDate.get(day.date) ?? new Set<string>();
        const onLeave = leaveOnDate.get(day.date) ?? new Set<string>();

        const candidates = activeDoctors.filter((doc) => {
          if (takenToday.has(doc.id)) return false;
          if (onLeave.has(doc.id)) return false;
          if (
            doc.max_shifts != null &&
            (totalByDoctor.get(doc.id) ?? 0) >= doc.max_shifts
          )
            return false;

          const hits = checkAssignment({
            requests: requestsByDoctor.get(doc.id) ?? [],
            iso: day.date,
            shift,
          });
          if (hits.some((h) => h.severity === "hard")) return false;
          if (options.respectSoftRequests && hits.length > 0) return false;

          if (
            options.avoidNightToMorning &&
            shift.group_name !== NIGHT_GROUP &&
            nightYesterday.has(doc.id)
          )
            return false;

          if (options.avoidBackToBack && workedYesterday.has(doc.id))
            return false;

          return true;
        });

        if (candidates.length === 0) {
          unfilled.push({
            date: day.date,
            shiftId: shift.id,
            shiftName: shift.name,
          });
          break;
        }

        // urutkan: beban total paling ringan → sesi sejenis paling sedikit →
        // akhir pekan paling sedikit (khusus weekend) → acak
        candidates.sort((a, b) => {
          const ta = totalByDoctor.get(a.id) ?? 0;
          const tb = totalByDoctor.get(b.id) ?? 0;
          if (ta !== tb) return ta - tb;

          const ga = groupByDoctor.get(a.id)?.get(shift.group_name) ?? 0;
          const gb = groupByDoctor.get(b.id)?.get(shift.group_name) ?? 0;
          if (ga !== gb) return ga - gb;

          if (day.isWeekend) {
            const wa = weekendByDoctor.get(a.id) ?? 0;
            const wb = weekendByDoctor.get(b.id) ?? 0;
            if (wa !== wb) return wa - wb;
          }

          return Math.random() - 0.5;
        });

        const picked = candidates[0];
        working.push({
          id: tempId(),
          date: day.date,
          shift_id: shift.id,
          doctor_id: picked.id,
          note: null,
          color: null,
        });
        added += 1;
        filled += 1;
        cellCount.set(key, filled);
        bump(picked.id, shift, day.date);

        const set = doctorsOnDate.get(day.date) ?? new Set<string>();
        set.add(picked.id);
        doctorsOnDate.set(day.date, set);

        const gmap = groupsOnDate.get(day.date) ?? new Map<string, string[]>();
        gmap.set(shift.group_name, [
          ...(gmap.get(shift.group_name) ?? []),
          picked.id,
        ]);
        groupsOnDate.set(day.date, gmap);
      }
    }
  }

  return { assignments: working, added, unfilled };
}

/**
 * Mengisi kolom Cuti otomatis dari data permintaan dokter
 * yang bersifat "tidak bisa jaga".
 */
export function deriveLeaveAssignments({
  days,
  leaveShiftId,
  doctors,
  requestsByDoctor,
  existing,
}: {
  days: MonthDay[];
  leaveShiftId: string;
  doctors: Doctor[];
  requestsByDoctor: Map<string, DoctorRequestParsed[]>;
  existing: EditorAssignment[];
}): EditorAssignment[] {
  const already = new Set(
    existing
      .filter((a) => a.shift_id === leaveShiftId)
      .map((a) => `${a.date}|${a.doctor_id}`)
  );

  const result: EditorAssignment[] = [];
  for (const day of days) {
    for (const doc of doctors) {
      if (!doc.active) continue;
      const requests = (requestsByDoctor.get(doc.id) ?? []).filter(
        (r) => r.kind === "unavailable" && r.severity === "hard"
      );
      const hit = requests.find((r) =>
        checkAssignment({
          requests: [r],
          iso: day.date,
          shift: { name: "x", group_name: "Pagi", kind: "duty" },
        }).length > 0
      );
      if (!hit) continue;
      if (already.has(`${day.date}|${doc.id}`)) continue;
      result.push({
        id: tempId(),
        date: day.date,
        shift_id: leaveShiftId,
        doctor_id: doc.id,
        note: hit.note,
        color: null,
      });
    }
  }
  return result;
}
