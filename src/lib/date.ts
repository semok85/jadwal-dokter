export const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

export const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** Membuat string tanggal YYYY-MM-DD tanpa terpengaruh timezone */
export function toISODate(year: number, month: number, day: number) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

export function parseISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y, month: m, day: d };
}

/** 0 = Minggu ... 6 = Sabtu */
export function weekdayOf(iso: string) {
  const { year, month, day } = parseISO(iso);
  return new Date(year, month - 1, day).getDay();
}

export function addDays(iso: string, amount: number) {
  const { year, month, day } = parseISO(iso);
  const d = new Date(year, month - 1, day + amount);
  return toISODate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export type MonthDay = {
  date: string;
  day: number;
  weekday: number;
  dayName: string;
  dayShort: string;
  isWeekend: boolean;
};

export function monthDays(year: number, month: number): MonthDay[] {
  const total = daysInMonth(year, month);
  const result: MonthDay[] = [];
  for (let day = 1; day <= total; day++) {
    const date = toISODate(year, month, day);
    const weekday = weekdayOf(date);
    result.push({
      date,
      day,
      weekday,
      dayName: DAY_NAMES[weekday],
      dayShort: DAY_SHORT[weekday],
      isWeekend: weekday === 0 || weekday === 6,
    });
  }
  return result;
}

export function formatMonthLabel(year: number, month: number) {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatDateLabel(iso: string) {
  const { year, month, day } = parseISO(iso);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatDateShort(iso: string) {
  const { month, day } = parseISO(iso);
  return `${day} ${MONTH_NAMES[month - 1].slice(0, 3)}`;
}

export function currentYearMonth() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function nextYearMonth(year: number, month: number) {
  return month === 12
    ? { year: year + 1, month: 1 }
    : { year, month: month + 1 };
}

export function prevYearMonth(year: number, month: number) {
  return month === 1
    ? { year: year - 1, month: 12 }
    : { year, month: month - 1 };
}
