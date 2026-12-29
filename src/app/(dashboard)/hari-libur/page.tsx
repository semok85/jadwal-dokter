import { getHolidays } from "@/server/queries";
import PageHeader from "@/app/shared/page-header";
import HolidayManager from "@/app/shared/holidays/holiday-manager";
import { routes } from "@/config/routes";
import { currentYearMonth } from "@/lib/date";

export const dynamic = "force-dynamic";

export const metadata = { title: "Hari Libur — Jadwal Jaga" };

export default function HolidaysPage() {
  const holidays = getHolidays();
  const { year } = currentYearMonth();
  const years = Array.from(new Set([year, year + 1, year - 1])).sort(
    (a, b) => b - a
  );

  return (
    <>
      <PageHeader
        title="Hari Libur"
        description="Tandai tanggal merah dan cuti bersama agar terlihat jelas pada grid jadwal serta terhitung pada statistik beban."
        breadcrumb={[
          { name: "Beranda", href: routes.dashboard },
          { name: "Hari Libur" },
        ]}
      />
      <HolidayManager holidays={holidays} years={years} />
    </>
  );
}
