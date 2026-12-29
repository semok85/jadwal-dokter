import { getDoctors, getRequests, getShifts } from "@/server/queries";
import PageHeader from "@/app/shared/page-header";
import RequestManager from "@/app/shared/requests/request-manager";
import { routes } from "@/config/routes";
import { currentYearMonth } from "@/lib/date";

export const dynamic = "force-dynamic";

export const metadata = { title: "Permintaan Jaga — Jadwal Jaga" };

export default function RequestsPage() {
  const doctors = getDoctors();
  const requests = getRequests();
  const shifts = getShifts();
  const { year, month } = currentYearMonth();

  return (
    <>
      <PageHeader
        title="Permintaan Jaga"
        description="Catat permintaan dokter setiap bulan — cuti, hari yang tidak bisa, atau sesi tertentu saja. Aturan di sini otomatis dipakai saat menyusun dan memvalidasi jadwal."
        breadcrumb={[
          { name: "Beranda", href: routes.dashboard },
          { name: "Permintaan Jaga" },
        ]}
      />
      <RequestManager
        doctors={doctors}
        requests={requests}
        shifts={shifts}
        defaultYear={year}
        defaultMonth={month}
      />
    </>
  );
}
