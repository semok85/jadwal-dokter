import { notFound } from "next/navigation";
import {
  getAssignments,
  getDoctors,
  getHolidays,
  getSchedule,
  getShifts,
} from "@/server/queries";
import { formatMonthLabel, monthDays } from "@/lib/date";
import { buildStats } from "@/lib/validate";
import { doctorLabel } from "@/lib/export";
import cn from "@/utils/class-names";
import PrintButton from "./print-button";

export const dynamic = "force-dynamic";

export default async function PrintSchedulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const schedule = getSchedule(id);
  if (!schedule) notFound();

  const shifts = getShifts().filter((s) => s.active);
  const doctors = getDoctors();
  const holidays = new Set(getHolidays(schedule.year).map((h) => h.date));
  const assignments = getAssignments(id).map((a) => ({
    id: a.id,
    date: a.date,
    shift_id: a.shift_id,
    doctor_id: a.doctor_id,
    note: a.note,
    color: a.color,
  }));

  const days = monthDays(schedule.year, schedule.month);
  const doctorById = new Map(doctors.map((d) => [d.id, d]));
  const groups = Array.from(
    new Set(shifts.filter((s) => s.kind === "duty").map((s) => s.group_name))
  );

  const cellMap = new Map<string, typeof assignments>();
  for (const a of assignments) {
    const key = `${a.date}|${a.shift_id}`;
    const list = cellMap.get(key);
    if (list) list.push(a);
    else cellMap.set(key, [a]);
  }

  const stats = buildStats({
    days,
    shifts,
    doctors,
    assignments,
    holidays,
  }).filter((s) => doctorById.get(s.doctorId)?.active);

  return (
    <main className="mx-auto max-w-[1400px] bg-gray-0 p-6">
      <PrintButton scheduleId={schedule.id} />

      <div className="print-area">
        <div className="mb-3 text-center">
          <h1 className="text-lg font-bold uppercase tracking-wide text-gray-900">
            {schedule.title}
          </h1>
          <p className="text-xs text-gray-600">
            {formatMonthLabel(schedule.year, schedule.month)}
          </p>
        </div>

        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr>
              <th className="border border-gray-400 bg-gray-100 px-1 py-1 text-center font-bold">
                Tgl
              </th>
              <th className="border border-gray-400 bg-gray-100 px-1 py-1 text-center font-bold">
                Hari
              </th>
              {shifts.map((shift) => (
                <th
                  key={shift.id}
                  className="border border-gray-400 px-1 py-1 text-center font-bold"
                  style={{
                    backgroundColor: shift.bg_color,
                    color: shift.text_color,
                  }}
                >
                  {shift.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day) => {
              const isRed = holidays.has(day.date) || day.weekday === 0;
              return (
                <tr key={day.date}>
                  <td
                    className={cn(
                      "border border-gray-400 px-1 py-0.5 text-center font-semibold",
                      isRed ? "bg-red text-white" : ""
                    )}
                  >
                    {day.day}
                  </td>
                  <td className="border border-gray-400 px-1 py-0.5">
                    {day.dayName}
                  </td>
                  {shifts.map((shift) => {
                    const items = cellMap.get(`${day.date}|${shift.id}`) ?? [];
                    return (
                      <td
                        key={shift.id}
                        className="border border-gray-400 px-1 py-0.5"
                        style={{
                          backgroundColor:
                            items[0]?.color || shift.bg_color,
                          color: shift.text_color,
                        }}
                      >
                        {items.map((item) => (
                          <div key={item.id} className="leading-tight">
                            {doctorLabel(doctorById.get(item.doctor_id))}
                            {item.note && (
                              <span className="opacity-70"> ({item.note})</span>
                            )}
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {schedule.note && (
          <p className="mt-3 text-[10px] text-gray-700">
            <b>Catatan:</b> {schedule.note}
          </p>
        )}

        <h2 className="mb-2 mt-6 text-sm font-bold text-gray-900">
          Rekap Beban Jaga
        </h2>
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr>
              <th className="border border-gray-400 bg-gray-100 px-1 py-1 text-start font-bold">
                Dokter
              </th>
              <th className="border border-gray-400 bg-gray-100 px-1 py-1 font-bold">
                Total
              </th>
              {groups.map((group) => (
                <th
                  key={group}
                  className="border border-gray-400 bg-gray-100 px-1 py-1 font-bold"
                >
                  {group}
                </th>
              ))}
              <th className="border border-gray-400 bg-gray-100 px-1 py-1 font-bold">
                Akhir pekan
              </th>
              <th className="border border-gray-400 bg-gray-100 px-1 py-1 font-bold">
                Libur
              </th>
            </tr>
          </thead>
          <tbody>
            {stats
              .sort((a, b) => b.total - a.total)
              .map((stat) => (
                <tr key={stat.doctorId}>
                  <td className="border border-gray-400 px-1 py-0.5">
                    {doctorById.get(stat.doctorId)?.name}
                  </td>
                  <td className="border border-gray-400 px-1 py-0.5 text-center font-semibold">
                    {stat.total}
                  </td>
                  {groups.map((group) => (
                    <td
                      key={group}
                      className="border border-gray-400 px-1 py-0.5 text-center"
                    >
                      {stat.byGroup[group] ?? 0}
                    </td>
                  ))}
                  <td className="border border-gray-400 px-1 py-0.5 text-center">
                    {stat.weekend}
                  </td>
                  <td className="border border-gray-400 px-1 py-0.5 text-center">
                    {stat.holiday}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
