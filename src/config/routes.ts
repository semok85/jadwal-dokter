export const routes = {
  dashboard: "/",
  schedules: "/jadwal",
  schedule: (id: string) => `/jadwal/${id}`,
  schedulePrint: (id: string) => `/cetak/${id}`,
  doctors: "/dokter",
  shifts: "/sesi",
  requests: "/permintaan",
  holidays: "/hari-libur",
  reports: "/rekap",
};
