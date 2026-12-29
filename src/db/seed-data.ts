/**
 * Data awal (seed) — diambil dari contoh jadwal K24 Klik Juli 2026.
 * Semua data ini bisa diubah / dihapus lewat halaman master.
 */

export const SEED_SHIFTS: Array<{
  id: string;
  name: string;
  group_name: string;
  start_time: string | null;
  end_time: string | null;
  bg_color: string;
  text_color: string;
  capacity: number;
  kind: "duty" | "leave";
}> = [
  {
    id: "pagi-1",
    name: "Pagi 1",
    group_name: "Pagi",
    start_time: "07:00",
    end_time: "14:00",
    bg_color: "#FEF3C7",
    text_color: "#78350F",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "pagi-2",
    name: "Pagi 2",
    group_name: "Pagi",
    start_time: "07:00",
    end_time: "14:00",
    bg_color: "#FDE68A",
    text_color: "#78350F",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "sore-1",
    name: "Sore 1",
    group_name: "Sore",
    start_time: "14:00",
    end_time: "21:00",
    bg_color: "#DBEAFE",
    text_color: "#1E3A8A",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "sore-2",
    name: "Sore 2",
    group_name: "Sore",
    start_time: "14:00",
    end_time: "21:00",
    bg_color: "#BFDBFE",
    text_color: "#1E3A8A",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "malam-1",
    name: "Malam 1",
    group_name: "Malam",
    start_time: "21:00",
    end_time: "07:00",
    bg_color: "#E9D5FF",
    text_color: "#4C1D95",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "malam-2",
    name: "Malam 2",
    group_name: "Malam",
    start_time: "21:00",
    end_time: "07:00",
    bg_color: "#DDD6FE",
    text_color: "#4C1D95",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "middle",
    name: "Middle",
    group_name: "Middle",
    start_time: "10:00",
    end_time: "17:00",
    bg_color: "#D1FAE5",
    text_color: "#065F46",
    capacity: 1,
    kind: "duty",
  },
  {
    id: "cuti",
    name: "Cuti",
    group_name: "Cuti",
    start_time: null,
    end_time: null,
    bg_color: "#FEE2E2",
    text_color: "#991B1B",
    capacity: 3,
    kind: "leave",
  },
];

export const SEED_DOCTORS: Array<{
  name: string;
  code: string | null;
  short_name: string;
  color: string;
}> = [
  {
    name: "dr. Hendry Kurnia Jati",
    code: "262",
    short_name: "Hendry",
    color: "#0EA5E9",
  },
  {
    name: "dr. Qintaro Makitsuna Maghsri",
    code: "269",
    short_name: "Qintaro",
    color: "#F59E0B",
  },
  {
    name: "dr. Ajeng Dennise Distelita",
    code: "259",
    short_name: "Ajeng",
    color: "#EC4899",
  },
  {
    name: "dr. Sem Oktavianus",
    code: "251",
    short_name: "Sem",
    color: "#6366F1",
  },
  {
    name: "dr. R R Parasthity Niwangsari",
    code: "265",
    short_name: "Raras",
    color: "#14B8A6",
  },
  {
    name: "dr. Shinta Frennanda",
    code: "255",
    short_name: "Shinta",
    color: "#EF4444",
  },
  {
    name: "dr. Teguh Priambodo",
    code: "252",
    short_name: "Teguh",
    color: "#22C55E",
  },
  { name: "dr. Faris Bariqi", code: null, short_name: "Faris", color: "#A855F7" },
  {
    name: "dr. Jessica Chandra Santoso",
    code: "263",
    short_name: "Jessica",
    color: "#F97316",
  },
  {
    name: "dr. Novia Bella Rianto",
    code: "258",
    short_name: "Bella",
    color: "#3B82F6",
  },
  { name: "dr. Anggreina", code: "256", short_name: "Ina", color: "#84CC16" },
  {
    name: "dr. Priska Pinki",
    code: "260",
    short_name: "Priska",
    color: "#D946EF",
  },
  {
    name: "dr. Septia Ika Wahyu Andani",
    code: "261",
    short_name: "Ika",
    color: "#06B6D4",
  },
  {
    name: "dr. James Soewardy",
    code: "266",
    short_name: "James",
    color: "#8B5CF6",
  },
  {
    name: "dr. Ferdy Firmansyah",
    code: null,
    short_name: "Ferdy",
    color: "#10B981",
  },
];

/**
 * Contoh permintaan jaga Agustus 2026 (dari catatan tulisan tangan),
 * dipakai sebagai contoh cara mengisi tiap jenis aturan.
 */
export const SEED_REQUESTS: Array<{
  short_name: string;
  year: number;
  month: number;
  kind: "unavailable" | "shift_block" | "shift_only" | "preferred";
  scope: "dates" | "range" | "weekday" | "month";
  dates?: number[];
  start_date?: string;
  end_date?: string;
  weekday?: number;
  shift_groups?: string[];
  severity: "hard" | "soft";
  note: string;
}> = [
  {
    short_name: "Shinta",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "range",
    start_date: "2026-08-15",
    end_date: "2026-08-20",
    severity: "hard",
    note: "Keperluan pribadi",
  },
  {
    short_name: "Shinta",
    year: 2026,
    month: 8,
    kind: "shift_only",
    scope: "dates",
    dates: [14],
    shift_groups: ["Pagi", "Sore"],
    severity: "hard",
    note: "Tgl 14 hanya pagi / sore",
  },
  {
    short_name: "Raras",
    year: 2026,
    month: 8,
    kind: "shift_block",
    scope: "weekday",
    weekday: 5,
    shift_groups: ["Malam"],
    severity: "hard",
    note: "Jumat tidak malam",
  },
  {
    short_name: "Raras",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "weekday",
    weekday: 6,
    severity: "hard",
    note: "Sabtu tidak bisa jaga",
  },
  {
    short_name: "Raras",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "range",
    start_date: "2026-08-13",
    end_date: "2026-08-17",
    severity: "hard",
    note: "Cuti",
  },
  {
    short_name: "Ina",
    year: 2026,
    month: 8,
    kind: "shift_only",
    scope: "weekday",
    weekday: 5,
    shift_groups: ["Pagi"],
    severity: "hard",
    note: "Jumat hanya bisa pagi (keperluan keluarga)",
  },
  {
    short_name: "Teguh",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "range",
    start_date: "2026-08-21",
    end_date: "2026-08-25",
    severity: "hard",
    note: "Acara keluarga",
  },
  {
    short_name: "Ajeng",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "range",
    start_date: "2026-08-04",
    end_date: "2026-08-14",
    severity: "hard",
    note: "Umroh",
  },
  {
    short_name: "Bella",
    year: 2026,
    month: 8,
    kind: "shift_only",
    scope: "weekday",
    weekday: 6,
    shift_groups: ["Pagi"],
    severity: "hard",
    note: "Sabtu hanya bisa pagi",
  },
  {
    short_name: "Bella",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "weekday",
    weekday: 0,
    severity: "hard",
    note: "Minggu tidak bisa jaga",
  },
  {
    short_name: "Bella",
    year: 2026,
    month: 8,
    kind: "shift_block",
    scope: "dates",
    dates: [3, 4, 17, 31],
    shift_groups: ["Pagi"],
    severity: "hard",
    note: "Tidak bisa pagi",
  },
  {
    short_name: "Bella",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "dates",
    dates: [7, 11, 12],
    severity: "hard",
    note: "Tidak bisa jaga",
  },
  {
    short_name: "Ika",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "dates",
    dates: [8, 9, 30],
    severity: "hard",
    note: "Acara keluarga",
  },
  {
    short_name: "Ika",
    year: 2026,
    month: 8,
    kind: "shift_block",
    scope: "dates",
    dates: [17, 25],
    shift_groups: ["Pagi", "Middle"],
    severity: "hard",
    note: "Tidak bisa pagi / middle",
  },
  {
    short_name: "Jessica",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "weekday",
    weekday: 5,
    severity: "hard",
    note: "Jumat tidak bisa jaga (ART pulang kampung)",
  },
  {
    short_name: "Jessica",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "weekday",
    weekday: 0,
    severity: "hard",
    note: "Minggu tidak bisa jaga (ART pulang kampung)",
  },
  {
    short_name: "James",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "range",
    start_date: "2026-08-01",
    end_date: "2026-08-07",
    severity: "hard",
    note: "Keperluan pribadi",
  },
  {
    short_name: "James",
    year: 2026,
    month: 8,
    kind: "unavailable",
    scope: "range",
    start_date: "2026-08-10",
    end_date: "2026-08-23",
    severity: "hard",
    note: "Acara pribadi",
  },
];
