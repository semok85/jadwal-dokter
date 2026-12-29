import Link from "next/link";
import {
  PiArrowRightBold,
  PiCalendarCheckDuotone,
  PiClockDuotone,
  PiNotePencilDuotone,
  PiStethoscopeDuotone,
} from "react-icons/pi";
import PageHeader from "@/app/shared/page-header";
import { routes } from "@/config/routes";
import { currentYearMonth, formatMonthLabel } from "@/lib/date";
import {
  getAssignmentCountBySchedule,
  getDashboardSummary,
  getRequests,
} from "@/server/queries";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  {
    title: "Susun jadwal bulan ini",
    description: "Buka daftar jadwal, buat bulan baru, atau lanjutkan draft.",
    href: routes.schedules,
    icon: <PiCalendarCheckDuotone className="h-5 w-5" />,
  },
  {
    title: "Catat permintaan dokter",
    description: "Cuti, hari yang tidak bisa, atau sesi tertentu saja.",
    href: routes.requests,
    icon: <PiNotePencilDuotone className="h-5 w-5" />,
  },
  {
    title: "Atur sesi & warna kolom",
    description: "Tambah sesi jaga baru dan ubah warna latar tiap unit.",
    href: routes.shifts,
    icon: <PiClockDuotone className="h-5 w-5" />,
  },
  {
    title: "Kelola data dokter",
    description: "Tambah dokter, atur kuota shift, dan warna penanda.",
    href: routes.doctors,
    icon: <PiStethoscopeDuotone className="h-5 w-5" />,
  },
];

export default function DashboardPage() {
  const summary = getDashboardSummary();
  const counts = getAssignmentCountBySchedule();
  const { year, month } = currentYearMonth();
  const monthRequests = getRequests({ year, month }).length;

  const stats = [
    { label: "Dokter aktif", value: summary.doctorCount },
    { label: "Sesi jaga", value: summary.shiftCount },
    { label: "Jadwal tersimpan", value: summary.scheduleCount },
    {
      label: `Permintaan ${formatMonthLabel(year, month)}`,
      value: monthRequests,
    },
  ];

  return (
    <>
      <PageHeader
        title="Beranda"
        description="Ringkasan penyusunan jadwal jaga dokter."
      >
        <Link
          href={routes.schedules}
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-dark"
        >
          Buka Jadwal <PiArrowRightBold className="ms-1.5 h-4 w-4" />
        </Link>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-gray-200 bg-gray-0 p-5"
          >
            <p className="text-sm text-gray-500">{stat.label}</p>
            <p className="mt-1 font-lexend text-2xl font-bold text-gray-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h5 className="mb-3">Jadwal terakhir diubah</h5>

          {summary.latest.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center">
              <p className="mb-4 text-gray-500">Belum ada jadwal tersimpan.</p>
              <Link
                href={routes.schedules}
                className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-dark"
              >
                Buat jadwal pertama
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {summary.latest.map((schedule) => (
                <Link
                  key={schedule.id}
                  href={routes.schedule(schedule.id)}
                  className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-0 p-4 transition hover:border-gray-400"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-gray-900">
                      {schedule.title}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatMonthLabel(schedule.year, schedule.month)} ·{" "}
                      {counts[schedule.id] ?? 0} penugasan
                    </p>
                  </div>
                  <span
                    className={
                      schedule.status === "published"
                        ? "rounded-full bg-green-lighter px-2.5 py-0.5 text-xs font-medium text-green-dark"
                        : "rounded-full bg-orange-lighter px-2.5 py-0.5 text-xs font-medium text-orange-dark"
                    }
                  >
                    {schedule.status === "published" ? "Terbit" : "Draft"}
                  </span>
                  <PiArrowRightBold className="h-4 w-4 shrink-0 text-gray-400" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div>
          <h5 className="mb-3">Aksi cepat</h5>
          <div className="space-y-2.5">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex gap-3 rounded-lg border border-gray-200 bg-gray-0 p-4 transition hover:border-gray-400"
              >
                <span className="mt-0.5 text-primary">{link.icon}</span>
                <span className="min-w-0">
                  <span className="block font-medium text-gray-900">
                    {link.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-500">
                    {link.description}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
