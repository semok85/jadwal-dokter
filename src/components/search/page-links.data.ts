import { routes } from "@/config/routes";

// Catatan: item tanpa href dirender sebagai label kelompok
export const pageLinks = [
  {
    name: "Utama",
  },
  {
    name: "Beranda",
    href: routes.dashboard,
  },
  {
    name: "Jadwal Jaga",
    href: routes.schedules,
  },
  {
    name: "Permintaan Jaga",
    href: routes.requests,
  },
  {
    name: "Master Data",
  },
  {
    name: "Data Dokter",
    href: routes.doctors,
  },
  {
    name: "Sesi / Unit Jaga",
    href: routes.shifts,
  },
  {
    name: "Hari Libur",
    href: routes.holidays,
  },
];
