import type { Doctor, ShiftType } from "@/db/types";
import { addDays, formatMonthLabel } from "@/lib/date";
import type { EditorAssignment } from "@/lib/validate";

/**
 * Pembuat berkas kalender (.ics / iCalendar, RFC 5545).
 *
 * Waktu ditulis sebagai "floating time" — tanpa penanda zona waktu — sehingga
 * jam 07:00 tetap terbaca 07:00 di kalender dokter tanpa perlu menyertakan
 * definisi zona waktu. Aman selama semua dokter berada di zona waktu yang sama.
 */

/** Karakter yang punya arti khusus di dalam nilai properti iCalendar */
function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Baris iCalendar maksimal 75 oktet; sisanya dilipat dengan awalan spasi */
function foldLine(line: string) {
  if (line.length <= 75) return line;
  const parts: string[] = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 74) {
    parts.push(" " + rest.slice(0, 74));
    rest = rest.slice(74);
  }
  if (rest) parts.push(" " + rest);
  return parts.join("\r\n");
}

const compactDate = (iso: string) => iso.replace(/-/g, "");
const compactTime = (time: string) => time.replace(":", "") + "00";

function stampNow() {
  return new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

type IcsEvent = {
  uid: string;
  summary: string;
  description?: string;
  /** tanggal mulai (YYYY-MM-DD) */
  date: string;
  shift: ShiftType;
};

function eventLines(event: IcsEvent, stamp: string): string[] {
  const { shift } = event;
  const lines = [`BEGIN:VEVENT`, `UID:${event.uid}`, `DTSTAMP:${stamp}`];

  if (shift.start_time && shift.end_time) {
    // sesi lintas tengah malam (mis. 21:00–07:00) berakhir di hari berikutnya
    const endDate =
      shift.end_time <= shift.start_time ? addDays(event.date, 1) : event.date;
    lines.push(
      `DTSTART:${compactDate(event.date)}T${compactTime(shift.start_time)}`,
      `DTEND:${compactDate(endDate)}T${compactTime(shift.end_time)}`
    );
  } else {
    // tanpa jam (mis. kolom cuti) → acara sepanjang hari
    lines.push(
      `DTSTART;VALUE=DATE:${compactDate(event.date)}`,
      `DTEND;VALUE=DATE:${compactDate(addDays(event.date, 1))}`
    );
  }

  lines.push(`SUMMARY:${escapeText(event.summary)}`);
  if (event.description) {
    lines.push(`DESCRIPTION:${escapeText(event.description)}`);
  }
  lines.push("END:VEVENT");
  return lines;
}

/**
 * Berkas kalender berisi seluruh jadwal seorang dokter pada satu bulan.
 * Hasilnya bisa dibuka langsung di Google Calendar / Apple Calendar.
 */
export function buildDoctorIcs({
  doctor,
  shifts,
  assignments,
  year,
  month,
  calendarName,
}: {
  doctor: Doctor;
  shifts: ShiftType[];
  assignments: EditorAssignment[];
  year: number;
  month: number;
  calendarName?: string;
}) {
  const shiftById = new Map(shifts.map((s) => [s.id, s]));
  const stamp = stampNow();

  const mine = assignments
    .filter((a) => a.doctor_id === doctor.id && shiftById.has(a.shift_id))
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.shift_id.localeCompare(b.shift_id)
    );

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jadwal Jaga Dokter//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(
      calendarName ?? `Jaga ${doctor.short_name || doctor.name} — ${formatMonthLabel(year, month)}`
    )}`,
  ];

  for (const a of mine) {
    const shift = shiftById.get(a.shift_id)!;
    const prefix = shift.kind === "leave" ? "" : "Jaga ";
    lines.push(
      ...eventLines(
        {
          uid: `${a.id}@jadwal-jaga`,
          summary: `${prefix}${shift.name}`,
          description: a.note ?? undefined,
          date: a.date,
          shift,
        },
        stamp
      )
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** Jumlah sesi yang akan masuk ke berkas kalender seorang dokter */
export function countDoctorEvents(
  doctorId: string,
  assignments: EditorAssignment[]
) {
  return assignments.filter((a) => a.doctor_id === doctorId).length;
}
