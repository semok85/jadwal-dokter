export type Doctor = {
  id: string;
  name: string;
  code: string | null;
  short_name: string | null;
  color: string;
  phone: string | null;
  active: number;
  max_shifts: number | null;
  min_shifts: number | null;
  notes: string | null;
  sort_order: number;
  created_at: string;
};

/** Sesi jaga / unit jaga -> kolom pada grid jadwal */
export type ShiftType = {
  id: string;
  name: string;
  /** dipakai untuk aturan permintaan: Pagi / Sore / Malam / Middle / Cuti */
  group_name: string;
  start_time: string | null;
  end_time: string | null;
  bg_color: string;
  text_color: string;
  /** jumlah dokter yang dibutuhkan per hari */
  capacity: number;
  /** duty = jaga, leave = kolom cuti/libur */
  kind: "duty" | "leave";
  sort_order: number;
  active: number;
};

export type Schedule = {
  id: string;
  title: string;
  year: number;
  month: number; // 1-12
  status: "draft" | "published";
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type Assignment = {
  id: string;
  schedule_id: string;
  date: string; // YYYY-MM-DD
  shift_id: string;
  doctor_id: string;
  note: string | null;
  /** override warna latar sel (opsional) */
  color: string | null;
  slot: number;
};

export type Holiday = {
  id: string;
  date: string;
  name: string;
  is_national: number;
};

export type RequestKind =
  | "unavailable" // tidak bisa jaga sama sekali
  | "shift_block" // tidak bisa sesi tertentu
  | "shift_only" // hanya bisa sesi tertentu
  | "preferred"; // lebih suka sesi tertentu (soft)

export type RequestScope =
  | "dates" // tanggal-tanggal tertentu
  | "range" // rentang tanggal
  | "weekday" // hari dalam seminggu (0=Minggu)
  | "month"; // sepanjang bulan

export type DoctorRequest = {
  id: string;
  doctor_id: string;
  /** null = berlaku permanen setiap bulan */
  year: number | null;
  month: number | null;
  kind: RequestKind;
  scope: RequestScope;
  /** JSON array of "YYYY-MM-DD" atau angka tanggal (1-31) */
  dates: string | null;
  start_date: string | null;
  end_date: string | null;
  weekday: number | null;
  /** JSON array of group_name */
  shift_groups: string | null;
  /** hard = wajib dipatuhi, soft = sebaiknya */
  severity: "hard" | "soft";
  note: string | null;
  created_at: string;
};

export type DoctorRequestParsed = Omit<
  DoctorRequest,
  "dates" | "shift_groups"
> & {
  dates: string[];
  shift_groups: string[];
};
