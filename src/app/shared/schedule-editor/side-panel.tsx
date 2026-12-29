"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Text } from "rizzui";
import {
  PiCheckCircleBold,
  PiDownloadSimpleBold,
  PiWarningBold,
  PiWarningCircleBold,
} from "react-icons/pi";
import type { Doctor } from "@/db/types";
import {
  DEFAULT_MAX_CONSECUTIVE_DAYS as MAX_CONSECUTIVE_DAYS,
  type DoctorStat,
  type Issue,
} from "@/lib/validate";
import { formatDateShort } from "@/lib/date";
import cn from "@/utils/class-names";

const ISSUE_LABEL: Record<Issue["type"], string> = {
  double: "Dobel shift",
  request: "Permintaan",
  leave: "Cuti",
  rest: "Istirahat",
  empty: "Slot kosong",
  quota: "Kuota",
  streak: "Beruntun",
};

export default function SidePanel({
  issues,
  stats,
  doctors,
  groups,
  highlightDoctorId,
  onHighlight,
  onFocusIssue,
  onExportStats,
}: {
  issues: Issue[];
  stats: DoctorStat[];
  doctors: Doctor[];
  groups: string[];
  highlightDoctorId: string | null;
  onHighlight: (id: string | null) => void;
  onFocusIssue: (issue: Issue) => void;
  onExportStats: () => void;
}) {
  const [tab, setTab] = useState<"konflik" | "statistik">("konflik");
  const [showWarnings, setShowWarnings] = useState(true);

  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  const visibleIssues = showWarnings ? issues : errors;

  const doctorById = useMemo(
    () => new Map(doctors.map((d) => [d.id, d])),
    [doctors]
  );

  const sortedStats = useMemo(
    () =>
      [...stats]
        .filter((s) => doctorById.get(s.doctorId)?.active)
        .sort((a, b) => b.total - a.total),
    [stats, doctorById]
  );

  const maxTotal = Math.max(1, ...sortedStats.map((s) => s.total));

  return (
    <div className="flex h-full flex-col rounded-lg border border-gray-200 bg-gray-0">
      <div className="flex border-b border-gray-200">
        <button
          type="button"
          onClick={() => setTab("konflik")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium transition",
            tab === "konflik"
              ? "border-b-2 border-primary text-primary"
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          Konflik
          {errors.length > 0 && (
            <Badge size="sm" color="danger" className="text-[10px]">
              {errors.length}
            </Badge>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("statistik")}
          className={cn(
            "flex-1 px-3 py-2.5 text-sm font-medium transition",
            tab === "statistik"
              ? "border-b-2 border-primary text-primary"
              : "text-gray-500 hover:text-gray-800"
          )}
        >
          Beban Jaga
        </button>
      </div>

      {tab === "konflik" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
            <div className="flex gap-1.5">
              <Badge variant="flat" color="danger" size="sm">
                {errors.length} error
              </Badge>
              <Badge variant="flat" color="warning" size="sm">
                {warnings.length} peringatan
              </Badge>
            </div>
            <button
              type="button"
              onClick={() => setShowWarnings((v) => !v)}
              className="text-xs text-primary hover:underline"
            >
              {showWarnings ? "hanya error" : "tampilkan semua"}
            </button>
          </div>

          <div className="jadwal-scroll min-h-0 flex-1 overflow-y-auto p-2">
            {visibleIssues.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                <PiCheckCircleBold className="h-8 w-8 text-green" />
                <Text className="text-sm text-gray-500">
                  Tidak ada masalah terdeteksi
                </Text>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {visibleIssues.slice(0, 200).map((issue) => (
                  <li key={issue.key}>
                    <button
                      type="button"
                      onClick={() => onFocusIssue(issue)}
                      className={cn(
                        "flex w-full gap-2 rounded-md border p-2 text-start transition hover:border-gray-400",
                        issue.level === "error"
                          ? "border-red-lighter bg-red-lighter/30"
                          : "border-orange-lighter bg-orange-lighter/30"
                      )}
                    >
                      {issue.level === "error" ? (
                        <PiWarningCircleBold className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red" />
                      ) : (
                        <PiWarningBold className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <Badge
                            size="sm"
                            variant="outline"
                            className="text-[10px]"
                          >
                            {ISSUE_LABEL[issue.type]}
                          </Badge>
                          <span className="text-[10px] text-gray-500">
                            {formatDateShort(issue.date)}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs leading-snug text-gray-700">
                          {issue.message}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
            <Text className="text-xs text-gray-500">
              Total shift per dokter
            </Text>
            <Button size="sm" variant="text" onClick={onExportStats}>
              <PiDownloadSimpleBold className="me-1 h-3.5 w-3.5" /> CSV
            </Button>
          </div>

          <div className="jadwal-scroll min-h-0 flex-1 overflow-y-auto p-2">
            <ul className="space-y-2">
              {sortedStats.map((stat) => {
                const doctor = doctorById.get(stat.doctorId);
                if (!doctor) return null;
                const highlighted = highlightDoctorId === doctor.id;
                return (
                  <li key={stat.doctorId}>
                    <button
                      type="button"
                      onClick={() =>
                        onHighlight(highlighted ? null : doctor.id)
                      }
                      className={cn(
                        "w-full rounded-md border p-2 text-start transition",
                        highlighted
                          ? "border-primary bg-primary-lighter/40"
                          : "border-gray-200 hover:border-gray-400"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: doctor.color }}
                        />
                        <Text className="min-w-0 flex-1 truncate text-xs font-medium text-gray-900">
                          {doctor.short_name || doctor.name}
                        </Text>
                        <Text className="text-xs font-semibold text-gray-900">
                          {stat.total}
                        </Text>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(stat.total / maxTotal) * 100}%`,
                            backgroundColor: doctor.color,
                          }}
                        />
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] text-gray-500">
                        {groups.map((group) => (
                          <span
                            key={group}
                            className="rounded bg-gray-100 px-1 py-0.5"
                          >
                            {group} {stat.byGroup[group] ?? 0}
                          </span>
                        ))}
                        <span className="rounded bg-gray-100 px-1 py-0.5">
                          Akhir pekan {stat.weekend}
                        </span>
                        <span
                          className={cn(
                            "rounded px-1 py-0.5",
                            stat.maxStreak >= MAX_CONSECUTIVE_DAYS
                              ? "bg-orange-lighter text-orange-dark"
                              : "bg-gray-100"
                          )}
                          title="Hari jaga berturut-turut terpanjang"
                        >
                          Beruntun {stat.maxStreak}
                        </span>
                        {stat.leave > 0 && (
                          <span className="rounded bg-red-lighter px-1 py-0.5 text-red-dark">
                            Cuti {stat.leave}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
