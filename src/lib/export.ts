import type { Doctor, ShiftType } from "@/db/types";
import { DAY_NAMES, MonthDay, formatMonthLabel } from "@/lib/date";
import type { DoctorStat, EditorAssignment } from "@/lib/validate";

function escapeCsv(value: string) {
  if (/[",\n;]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function toCsv(rows: string[][]) {
  return rows.map((row) => row.map(escapeCsv).join(";")).join("\r\n");
}

export function doctorLabel(doctor: Doctor | undefined) {
  if (!doctor) return "";
  return doctor.code ? `${doctor.name}-${doctor.code}` : doctor.name;
}

export function buildScheduleCsv({
  days,
  shifts,
  doctors,
  assignments,
  holidays,
}: {
  days: MonthDay[];
  shifts: ShiftType[];
  doctors: Doctor[];
  assignments: EditorAssignment[];
  holidays: Set<string>;
}) {
  const doctorById = new Map(doctors.map((d) => [d.id, d]));
  const byCell = new Map<string, EditorAssignment[]>();
  for (const a of assignments) {
    const key = `${a.date}|${a.shift_id}`;
    const list = byCell.get(key);
    if (list) list.push(a);
    else byCell.set(key, [a]);
  }

  const header = [
    "Tanggal",
    "Hari",
    ...shifts.map((s) => s.name),
    "Keterangan Hari",
  ];

  const rows = days.map((day) => [
    String(day.day),
    day.dayName,
    ...shifts.map((shift) =>
      (byCell.get(`${day.date}|${shift.id}`) ?? [])
        .map((a) => {
          const label = doctorLabel(doctorById.get(a.doctor_id));
          return a.note ? `${label} (${a.note})` : label;
        })
        .join(" / ")
    ),
    holidays.has(day.date) ? "Libur" : "",
  ]);

  return toCsv([header, ...rows]);
}

export function buildStatsCsv({
  stats,
  doctors,
  groups,
}: {
  stats: DoctorStat[];
  doctors: Doctor[];
  groups: string[];
}) {
  const doctorById = new Map(doctors.map((d) => [d.id, d]));
  const header = [
    "Dokter",
    "Kode",
    "Total shift",
    ...groups,
    "Akhir pekan",
    "Hari libur",
    "Hari cuti",
    "Beruntun terpanjang",
  ];

  const rows = stats
    .filter((s) => doctorById.has(s.doctorId))
    .map((s) => {
      const doctor = doctorById.get(s.doctorId)!;
      return [
        doctor.name,
        doctor.code ?? "",
        String(s.total),
        ...groups.map((g) => String(s.byGroup[g] ?? 0)),
        String(s.weekend),
        String(s.holiday),
        String(s.leave),
        String(s.maxStreak),
      ];
    });

  return toCsv([header, ...rows]);
}

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, csv: string) {
  // BOM supaya Excel membaca UTF-8 dengan benar
  download(filename, new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" }));
}

export function downloadIcs(filename: string, ics: string) {
  download(filename, new Blob([ics], { type: "text/calendar;charset=utf-8;" }));
}

/** Nama berkas aman untuk semua sistem berkas */
export function safeFileName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function scheduleFileName(
  year: number,
  month: number,
  suffix: string
) {
  return `${formatMonthLabel(year, month).replace(" ", "-")}-${suffix}.csv`;
}

export { DAY_NAMES };
