import { getDoctors } from "@/server/queries";
import PageHeader from "@/app/shared/page-header";
import DoctorManager from "@/app/shared/doctors/doctor-manager";
import { routes } from "@/config/routes";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dokter — Jadwal Jaga" };

export default function DoctorsPage() {
  const doctors = getDoctors();

  return (
    <>
      <PageHeader
        title="Data Dokter"
        description="Daftar dokter yang bisa dijadwalkan. Warna penanda dipakai pada grid jadwal, dan kuota shift dipakai saat penyusunan otomatis."
        breadcrumb={[{ name: "Beranda", href: routes.dashboard }, { name: "Dokter" }]}
      />
      <DoctorManager doctors={doctors} />
    </>
  );
}
