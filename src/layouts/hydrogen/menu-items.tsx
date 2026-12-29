import { routes } from "@/config/routes";
import {
  PiCalendarCheckDuotone,
  PiClockDuotone,
  PiConfettiDuotone,
  PiHouseLineDuotone,
  PiNotePencilDuotone,
  PiStethoscopeDuotone,
} from "react-icons/pi";

export type MenuItem = {
  name: string;
  href?: string;
  icon?: React.ReactNode;
  badge?: string;
  dropdownItems?: Array<{ name: string; href: string; badge?: string }>;
};

// Catatan: item tanpa href dirender sebagai label kelompok
export const menuItems: MenuItem[] = [
  {
    name: "Utama",
  },
  {
    name: "Beranda",
    href: routes.dashboard,
    icon: <PiHouseLineDuotone />,
  },
  {
    name: "Jadwal Jaga",
    href: routes.schedules,
    icon: <PiCalendarCheckDuotone />,
  },
  {
    name: "Permintaan Jaga",
    href: routes.requests,
    icon: <PiNotePencilDuotone />,
  },

  {
    name: "Master Data",
  },
  {
    name: "Data Dokter",
    href: routes.doctors,
    icon: <PiStethoscopeDuotone />,
  },
  {
    name: "Sesi / Unit Jaga",
    href: routes.shifts,
    icon: <PiClockDuotone />,
  },
  {
    name: "Hari Libur",
    href: routes.holidays,
    icon: <PiConfettiDuotone />,
  },
];
