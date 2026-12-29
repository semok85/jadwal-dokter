import { notFound } from "next/navigation";
import PageHeader from "@/app/shared/page-header";
import ScheduleEditor from "@/app/shared/schedule-editor/editor";
import ScheduleMeta from "@/app/shared/schedules/schedule-meta";
import { routes } from "@/config/routes";
import { formatMonthLabel } from "@/lib/date";
import {
  getAssignments,
  getDoctors,
  getNeighborAssignments,
  getHolidays,
  getRequests,
  getSchedule,
  getShifts,
} from "@/server/queries";

export const dynamic = "force-dynamic";

export default async function SchedulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const schedule = getSchedule(id);
  if (!schedule) notFound();

  const shifts = getShifts();
  const doctors = getDoctors();
  const holidays = getHolidays(schedule.year);
  const requests = getRequests({
    year: schedule.year,
    month: schedule.month,
  });
  const toEditorAssignment = (a: {
    id: string;
    date: string;
    shift_id: string;
    doctor_id: string;
    note: string | null;
    color: string | null;
  }) => ({
    id: a.id,
    date: a.date,
    shift_id: a.shift_id,
    doctor_id: a.doctor_id,
    note: a.note,
    color: a.color,
  });

  const assignments = getAssignments(id).map(toEditorAssignment);
  // konteks bulan tetangga: dipakai hanya untuk validasi lintas bulan
  const contextAssignments = getNeighborAssignments(
    schedule.year,
    schedule.month
  ).map(toEditorAssignment);

  return (
    <>
      <PageHeader
        title={schedule.title}
        description={`Seret nama dokter dari panel kiri ke sel jadwal. Klik sel kosong untuk melihat dokter yang tersedia, klik nama pada jadwal untuk menambahkan keterangan atau warna khusus.`}
        breadcrumb={[
          { name: "Beranda", href: routes.dashboard },
          { name: "Jadwal", href: routes.schedules },
          { name: formatMonthLabel(schedule.year, schedule.month) },
        ]}
      >
        <ScheduleMeta schedule={schedule} />
      </PageHeader>

      <ScheduleEditor
        schedule={schedule}
        shifts={shifts}
        doctors={doctors}
        initialAssignments={assignments}
        contextAssignments={contextAssignments}
        requests={requests}
        holidays={holidays}
      />
    </>
  );
}
