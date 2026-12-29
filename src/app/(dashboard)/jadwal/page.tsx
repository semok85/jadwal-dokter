import { getAssignmentCountBySchedule, getSchedules } from "@/server/queries";
import PageHeader from "@/app/shared/page-header";
import ScheduleList from "@/app/shared/schedules/schedule-list";
import { routes } from "@/config/routes";

export const dynamic = "force-dynamic";

export const metadata = { title: "Jadwal Jaga" };

export default function SchedulesPage() {
  const schedules = getSchedules();
  const counts = getAssignmentCountBySchedule();

  return (
    <>
      <PageHeader
        title="Jadwal Jaga"
        description="Setiap bulan disimpan sebagai satu jadwal. Buka jadwal untuk menyusun shift dengan drag & drop."
        breadcrumb={[
          { name: "Beranda", href: routes.dashboard },
          { name: "Jadwal" },
        ]}
      />
      <ScheduleList schedules={schedules} counts={counts} />
    </>
  );
}
