import { getShifts } from "@/server/queries";
import PageHeader from "@/app/shared/page-header";
import ShiftManager from "@/app/shared/shifts/shift-manager";
import { routes } from "@/config/routes";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sesi Jaga — Jadwal Jaga" };

export default function ShiftsPage() {
  const shifts = getShifts();

  return (
    <>
      <PageHeader
        title="Sesi / Unit Jaga"
        description="Atur kolom jadwal: nama sesi, jam, jumlah dokter yang dibutuhkan, dan warna latar tiap unit jaga."
        breadcrumb={[
          { name: "Beranda", href: routes.dashboard },
          { name: "Sesi Jaga" },
        ]}
      />
      <ShiftManager shifts={shifts} />
    </>
  );
}
