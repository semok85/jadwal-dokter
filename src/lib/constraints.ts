import type { DoctorRequest, DoctorRequestParsed, ShiftType } from "@/db/types";
import { parseISO, weekdayOf } from "@/lib/date";

export function parseRequest(req: DoctorRequest): DoctorRequestParsed {
  let dates: string[] = [];
  let shift_groups: string[] = [];
  try {
    dates = req.dates ? JSON.parse(req.dates) : [];
  } catch {
    dates = [];
  }
  try {
    shift_groups = req.shift_groups ? JSON.parse(req.shift_groups) : [];
  } catch {
    shift_groups = [];
  }
  return {
    ...req,
    dates: dates.map(String),
    shift_groups: shift_groups.map(String),
  };
}

export function parseRequests(rows: DoctorRequest[]): DoctorRequestParsed[] {
  return rows.map(parseRequest);
}

/** Apakah aturan ini berlaku untuk bulan yang sedang disusun? */
export function requestAppliesToMonth(
  req: DoctorRequestParsed,
  year: number,
  month: number
) {
  if (req.year == null && req.month == null) return true; // permanen
  if (req.year != null && req.year !== year) return false;
  if (req.month != null && req.month !== month) return false;
  return true;
}

/** Apakah aturan ini berlaku untuk tanggal tertentu (YYYY-MM-DD)? */
export function requestAppliesToDate(req: DoctorRequestParsed, iso: string) {
  const { year, month, day } = parseISO(iso);
  if (!requestAppliesToMonth(req, year, month)) return false;

  switch (req.scope) {
    case "month":
      return true;
    case "weekday":
      return req.weekday != null && weekdayOf(iso) === req.weekday;
    case "range": {
      if (!req.start_date || !req.end_date) return false;
      return iso >= req.start_date && iso <= req.end_date;
    }
    case "dates": {
      return req.dates.some((d) => {
        // dukung dua format: "2026-08-14" atau "14"
        if (d.includes("-")) return d === iso;
        return Number(d) === day;
      });
    }
    default:
      return false;
  }
}

export type ConstraintHit = {
  requestId: string;
  severity: "hard" | "soft";
  message: string;
};

/**
 * Cek apakah seorang dokter boleh ditempatkan pada sesi tertentu di tanggal tertentu.
 * Mengembalikan daftar pelanggaran (kosong = aman).
 */
export function checkAssignment({
  requests,
  iso,
  shift,
}: {
  /** aturan milik dokter yang bersangkutan saja */
  requests: DoctorRequestParsed[];
  iso: string;
  shift: Pick<ShiftType, "name" | "group_name" | "kind">;
}): ConstraintHit[] {
  // kolom cuti/libur tidak perlu divalidasi
  if (shift.kind === "leave") return [];

  const hits: ConstraintHit[] = [];

  for (const req of requests) {
    if (!requestAppliesToDate(req, iso)) continue;

    const groups = req.shift_groups;
    const label = req.note ? ` (${req.note})` : "";

    if (req.kind === "unavailable") {
      hits.push({
        requestId: req.id,
        severity: req.severity,
        message: `Tidak bisa jaga pada tanggal ini${label}`,
      });
      continue;
    }

    if (req.kind === "shift_block" && groups.includes(shift.group_name)) {
      hits.push({
        requestId: req.id,
        severity: req.severity,
        message: `Tidak bisa sesi ${groups.join("/")}${label}`,
      });
      continue;
    }

    if (
      req.kind === "shift_only" &&
      groups.length > 0 &&
      !groups.includes(shift.group_name)
    ) {
      hits.push({
        requestId: req.id,
        severity: req.severity,
        message: `Hanya bisa sesi ${groups.join("/")}${label}`,
      });
      continue;
    }

    if (
      req.kind === "preferred" &&
      groups.length > 0 &&
      !groups.includes(shift.group_name)
    ) {
      hits.push({
        requestId: req.id,
        severity: "soft",
        message: `Lebih memilih sesi ${groups.join("/")}${label}`,
      });
    }
  }

  return hits;
}

/** Kelompokkan aturan berdasarkan dokter untuk akses cepat */
export function groupRequestsByDoctor(requests: DoctorRequestParsed[]) {
  const map = new Map<string, DoctorRequestParsed[]>();
  for (const r of requests) {
    const list = map.get(r.doctor_id);
    if (list) list.push(r);
    else map.set(r.doctor_id, [r]);
  }
  return map;
}

/** Ringkasan aturan menjadi teks singkat, dipakai di tabel permintaan */
export function describeRequest(
  req: DoctorRequestParsed,
  dayNames: string[]
): string {
  const kindLabel: Record<string, string> = {
    unavailable: "Tidak bisa jaga",
    shift_block: `Tidak bisa sesi ${req.shift_groups.join("/")}`,
    shift_only: `Hanya bisa sesi ${req.shift_groups.join("/")}`,
    preferred: `Prefer sesi ${req.shift_groups.join("/")}`,
  };

  let when = "";
  switch (req.scope) {
    case "month":
      when = "sepanjang bulan";
      break;
    case "weekday":
      when = `setiap hari ${dayNames[req.weekday ?? 0]}`;
      break;
    case "range":
      when = `tgl ${req.start_date?.slice(8)}–${req.end_date?.slice(8)}`;
      break;
    case "dates":
      when = `tgl ${req.dates
        .map((d) => (d.includes("-") ? Number(d.slice(8)) : d))
        .join(", ")}`;
      break;
  }

  return `${kindLabel[req.kind] ?? req.kind} ${when}`;
}
