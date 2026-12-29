import type { Doctor, DoctorRequestParsed, ShiftType } from "@/db/types";
import { checkAssignment } from "@/lib/constraints";
import { addDays, formatDateShort, MonthDay } from "@/lib/date";

export type EditorAssignment = {
  id: string;
  date: string;
  shift_id: string;
  doctor_id: string;
  note: string | null;
  color: string | null;
};

export type IssueLevel = "error" | "warning";

export type Issue = {
  key: string;
  level: IssueLevel;
  type:
    | "double"
    | "request"
    | "leave"
    | "rest"
    | "empty"
    | "quota"
    | "streak";
  date: string;
  shiftId?: string;
  doctorId?: string;
  message: string;
};

export type ValidateInput = {
  days: MonthDay[];
  shifts: ShiftType[];
  doctors: Doctor[];
  assignments: EditorAssignment[];
  /**
   * Assignment di luar bulan ini (ekor bulan sebelumnya & awal bulan
   * berikutnya). Hanya dipakai sebagai konteks pemeriksaan lintas bulan —
   * tidak pernah ikut dihitung sebagai beban bulan ini.
   */
  contextAssignments?: EditorAssignment[];
  requestsByDoctor: Map<string, DoctorRequestParsed[]>;
  holidays: Set<string>;
  options?: {
    checkRest?: boolean;
    checkEmpty?: boolean;
    checkQuota?: boolean;
    checkStreak?: boolean;
    /** panjang rentetan hari jaga yang mulai diberi peringatan */
    maxConsecutiveDays?: number;
  };
};

const NIGHT_GROUP = "Malam";

/** mulai dari berapa hari jaga berturut-turut kita beri peringatan */
export const DEFAULT_MAX_CONSECUTIVE_DAYS = 4;

export function validateSchedule({
  days,
  shifts,
  doctors,
  assignments,
  contextAssignments = [],
  requestsByDoctor,
  options = {},
}: Omit<ValidateInput, "holidays"> & { holidays?: Set<string> }): Issue[] {
  const {
    checkRest = true,
    checkEmpty = true,
    checkQuota = true,
    checkStreak = true,
    maxConsecutiveDays = DEFAULT_MAX_CONSECUTIVE_DAYS,
  } = options;

  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const doctorById = new Map(doctors.map((d) => [d.id, d]));
  const issues: Issue[] = [];

  const nameOf = (id: string) =>
    doctorById.get(id)?.short_name || doctorById.get(id)?.name || "Dokter";

  const monthStart = days[0]?.date ?? "";
  const monthEnd = days[days.length - 1]?.date ?? "";

  // assignment bulan ini + konteks bulan tetangga; dipakai untuk pemeriksaan
  // yang perlu melihat melewati batas bulan (istirahat & hari beruntun)
  const withContext = [
    ...assignments,
    ...contextAssignments.filter((a) => a.date < monthStart || a.date > monthEnd),
  ];

  // index: date -> assignments (termasuk tanggal konteks di luar bulan ini)
  const byDate = new Map<string, EditorAssignment[]>();
  for (const a of withContext) {
    const list = byDate.get(a.date);
    if (list) list.push(a);
    else byDate.set(a.date, [a]);
  }

  const insideMonth = (date: string) => date >= monthStart && date <= monthEnd;

  /**
   * Jaga malam pada `nightDate` lalu besoknya jaga lagi di sesi non-malam.
   * Malam → malam lagi tidak dihitung: jam istirahat siangnya tetap utuh.
   * Peringatan ditambatkan ke sel yang ada di grid bulan ini supaya tetap
   * bisa diklik walau pasangan harinya jatuh di bulan sebelah.
   */
  function checkRestAfterNight(nightDate: string) {
    const nextDate = addDays(nightDate, 1);
    const nextAssignments = byDate.get(nextDate) ?? [];
    const nightDoctors = (byDate.get(nightDate) ?? []).filter(
      (a) => shiftById.get(a.shift_id)?.group_name === NIGHT_GROUP
    );
    for (const night of nightDoctors) {
      const clash = nextAssignments.find((a) => {
        const s = shiftById.get(a.shift_id);
        return (
          a.doctor_id === night.doctor_id &&
          s?.kind === "duty" &&
          s.group_name !== NIGHT_GROUP
        );
      });
      if (!clash) continue;
      const anchorNext = insideMonth(nextDate);
      issues.push({
        key: `rest-${nightDate}-${night.doctor_id}`,
        level: "warning",
        type: "rest",
        date: anchorNext ? nextDate : nightDate,
        doctorId: night.doctor_id,
        shiftId: anchorNext ? clash.shift_id : night.shift_id,
        message: `${nameOf(night.doctor_id)} jaga malam ${formatDateShort(nightDate)} lalu ${shiftById.get(clash.shift_id)?.name} ${formatDateShort(nextDate)} — istirahat kurang`,
      });
    }
  }

  // jaga malam di hari terakhir bulan sebelumnya yang bersambung ke tanggal 1
  if (checkRest && monthStart) checkRestAfterNight(addDays(monthStart, -1));

  for (const day of days) {
    const dayAssignments = byDate.get(day.date) ?? [];
    const duty = dayAssignments.filter(
      (a) => shiftById.get(a.shift_id)?.kind === "duty"
    );
    const leave = dayAssignments.filter(
      (a) => shiftById.get(a.shift_id)?.kind === "leave"
    );

    // 1. dokter kebagian dua sesi jaga di hari yang sama
    const seen = new Map<string, EditorAssignment[]>();
    for (const a of duty) {
      const list = seen.get(a.doctor_id);
      if (list) list.push(a);
      else seen.set(a.doctor_id, [a]);
    }
    for (const [doctorId, list] of Array.from(seen.entries())) {
      if (list.length > 1) {
        issues.push({
          key: `double-${day.date}-${doctorId}`,
          level: "error",
          type: "double",
          date: day.date,
          doctorId,
          shiftId: list[1].shift_id,
          message: `${nameOf(doctorId)} dijadwalkan ${list.length} sesi pada ${formatDateShort(day.date)} (${list
            .map((x) => shiftById.get(x.shift_id)?.name)
            .join(", ")})`,
        });
      }
    }

    // 2. dokter tercatat cuti tapi tetap dijadwalkan jaga
    const leaveDoctors = new Set(leave.map((a) => a.doctor_id));
    for (const a of duty) {
      if (leaveDoctors.has(a.doctor_id)) {
        issues.push({
          key: `leave-${day.date}-${a.doctor_id}`,
          level: "error",
          type: "leave",
          date: day.date,
          doctorId: a.doctor_id,
          shiftId: a.shift_id,
          message: `${nameOf(a.doctor_id)} tercatat cuti pada ${formatDateShort(day.date)} tetapi tetap dijadwalkan ${shiftById.get(a.shift_id)?.name}`,
        });
      }
    }

    // 3. pelanggaran permintaan dokter
    for (const a of duty) {
      const shift = shiftById.get(a.shift_id);
      if (!shift) continue;
      const hits = checkAssignment({
        requests: requestsByDoctor.get(a.doctor_id) ?? [],
        iso: day.date,
        shift,
      });
      for (const hit of hits) {
        issues.push({
          key: `req-${day.date}-${a.shift_id}-${a.doctor_id}-${hit.requestId}`,
          level: hit.severity === "hard" ? "error" : "warning",
          type: "request",
          date: day.date,
          doctorId: a.doctor_id,
          shiftId: a.shift_id,
          message: `${nameOf(a.doctor_id)} — ${shift.name} ${formatDateShort(day.date)}: ${hit.message}`,
        });
      }
    }

    // 4. jaga malam lalu besok jaga lagi non-malam (waktu istirahat kurang)
    if (checkRest) checkRestAfterNight(day.date);

    // 5. slot masih kosong
    if (checkEmpty) {
      for (const shift of shifts) {
        if (shift.kind !== "duty" || !shift.active) continue;
        const filled = duty.filter((a) => a.shift_id === shift.id).length;
        if (filled < shift.capacity) {
          issues.push({
            key: `empty-${day.date}-${shift.id}`,
            level: "warning",
            type: "empty",
            date: day.date,
            shiftId: shift.id,
            message: `${shift.name} ${formatDateShort(day.date)} masih kurang ${shift.capacity - filled} dokter`,
          });
        }
      }
    }
  }

  // 6. dijadwalkan beberapa hari jaga berturut-turut (informasi saja)
  if (checkStreak) {
    const streaks = findDutyStreaks({ shifts, assignments: withContext });
    for (const streak of streaksTouchingMonth(streaks, monthStart, monthEnd)) {
      if (streak.length < maxConsecutiveDays) continue;
      // tambatkan ke hari pertama rentetan yang masih ada di grid bulan ini
      const anchorDate =
        streak.start < monthStart ? monthStart : streak.start;
      const anchorShift = (byDate.get(anchorDate) ?? []).find(
        (a) =>
          a.doctor_id === streak.doctorId &&
          shiftById.get(a.shift_id)?.kind === "duty"
      );
      issues.push({
        key: `streak-${streak.doctorId}-${streak.start}`,
        level: "warning",
        type: "streak",
        date: anchorDate,
        doctorId: streak.doctorId,
        shiftId: anchorShift?.shift_id,
        message: `${nameOf(streak.doctorId)} jaga ${streak.length} hari berturut-turut (${formatDateShort(streak.start)} – ${formatDateShort(streak.end)})`,
      });
    }
  }

  // 7. melebihi kuota bulanan
  if (checkQuota) {
    const counts = new Map<string, number>();
    for (const a of assignments) {
      if (shiftById.get(a.shift_id)?.kind !== "duty") continue;
      counts.set(a.doctor_id, (counts.get(a.doctor_id) ?? 0) + 1);
    }
    for (const doctor of doctors) {
      const total = counts.get(doctor.id) ?? 0;
      if (doctor.max_shifts != null && total > doctor.max_shifts) {
        issues.push({
          key: `quota-max-${doctor.id}`,
          level: "warning",
          type: "quota",
          date: days[0]?.date ?? "",
          doctorId: doctor.id,
          message: `${nameOf(doctor.id)} mendapat ${total} shift, melebihi batas ${doctor.max_shifts}`,
        });
      }
      if (doctor.min_shifts != null && total < doctor.min_shifts && doctor.active) {
        issues.push({
          key: `quota-min-${doctor.id}`,
          level: "warning",
          type: "quota",
          date: days[0]?.date ?? "",
          doctorId: doctor.id,
          message: `${nameOf(doctor.id)} baru ${total} shift, minimal ${doctor.min_shifts}`,
        });
      }
    }
  }

  return issues;
}

/** Rentetan yang menyentuh bulan yang sedang dibuka (bukan milik bulan tetangga saja) */
function streaksTouchingMonth(
  streaks: DutyStreak[],
  monthStart: string,
  monthEnd: string
) {
  if (!monthStart || !monthEnd) return streaks;
  return streaks.filter((s) => s.end >= monthStart && s.start <= monthEnd);
}

export type DutyStreak = {
  doctorId: string;
  start: string;
  end: string;
  length: number;
};

/**
 * Kumpulan hari jaga berturut-turut per dokter.
 *
 * Hanya sesi `duty` yang dihitung — hari cuti / kosong memutus rentetan.
 * Rentetan dihitung dari tanggal apa pun yang diberikan, termasuk assignment
 * konteks dari bulan tetangga, sehingga rentetan lintas bulan tetap utuh.
 */
export function findDutyStreaks({
  shifts,
  assignments,
}: {
  shifts: ShiftType[];
  assignments: EditorAssignment[];
}): DutyStreak[] {
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const dutyDates = new Map<string, Set<string>>();
  for (const a of assignments) {
    if (shiftById.get(a.shift_id)?.kind !== "duty") continue;
    const set = dutyDates.get(a.doctor_id) ?? new Set<string>();
    set.add(a.date);
    dutyDates.set(a.doctor_id, set);
  }

  const streaks: DutyStreak[] = [];
  for (const [doctorId, dates] of Array.from(dutyDates.entries())) {
    const sorted = Array.from(dates).sort();
    let start = sorted[0];
    let end = sorted[0];
    let length = 1;

    for (const date of sorted.slice(1)) {
      if (date === addDays(end, 1)) {
        end = date;
        length += 1;
        continue;
      }
      streaks.push({ doctorId, start, end, length });
      start = date;
      end = date;
      length = 1;
    }
    streaks.push({ doctorId, start, end, length });
  }

  return streaks;
}

export type DoctorStat = {
  doctorId: string;
  total: number;
  byGroup: Record<string, number>;
  weekend: number;
  holiday: number;
  night: number;
  leave: number;
  /** rentetan hari jaga berturut-turut terpanjang dalam bulan ini */
  maxStreak: number;
};

export function buildStats({
  days,
  shifts,
  doctors,
  assignments,
  contextAssignments = [],
  holidays,
}: {
  days: MonthDay[];
  shifts: ShiftType[];
  doctors: Doctor[];
  assignments: EditorAssignment[];
  /** hanya dipakai untuk menyambung rentetan hari jaga lintas bulan */
  contextAssignments?: EditorAssignment[];
  holidays: Set<string>;
}): DoctorStat[] {
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const dayByDate = new Map(days.map((d) => [d.date, d]));
  const groups = Array.from(
    new Set(shifts.filter((s) => s.kind === "duty").map((s) => s.group_name))
  );

  const stats = new Map<string, DoctorStat>();
  for (const d of doctors) {
    stats.set(d.id, {
      doctorId: d.id,
      total: 0,
      byGroup: Object.fromEntries(groups.map((g) => [g, 0])),
      weekend: 0,
      holiday: 0,
      night: 0,
      leave: 0,
      maxStreak: 0,
    });
  }

  for (const a of assignments) {
    const stat = stats.get(a.doctor_id);
    const shift = shiftById.get(a.shift_id);
    if (!stat || !shift) continue;

    if (shift.kind === "leave") {
      stat.leave += 1;
      continue;
    }

    stat.total += 1;
    stat.byGroup[shift.group_name] = (stat.byGroup[shift.group_name] ?? 0) + 1;
    if (shift.group_name === "Malam") stat.night += 1;
    if (dayByDate.get(a.date)?.isWeekend) stat.weekend += 1;
    if (holidays.has(a.date)) stat.holiday += 1;
  }

  const monthStart = days[0]?.date ?? "";
  const monthEnd = days[days.length - 1]?.date ?? "";
  const withContext = [
    ...assignments,
    ...contextAssignments.filter(
      (a) => a.date < monthStart || a.date > monthEnd
    ),
  ];
  const streaks = findDutyStreaks({ shifts, assignments: withContext });
  for (const streak of streaksTouchingMonth(streaks, monthStart, monthEnd)) {
    const stat = stats.get(streak.doctorId);
    if (stat && streak.length > stat.maxStreak) stat.maxStreak = streak.length;
  }

  return Array.from(stats.values());
}
