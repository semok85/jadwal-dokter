"use client";

import { useMemo, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { Badge, Input, Text } from "rizzui";
import { PiMagnifyingGlassBold } from "react-icons/pi";
import type { Doctor } from "@/db/types";
import type { DoctorStat } from "@/lib/validate";
import cn from "@/utils/class-names";

function PoolItem({
  doctor,
  stat,
  highlighted,
  dimmed,
  onToggleHighlight,
}: {
  doctor: Doctor;
  stat: DoctorStat | undefined;
  highlighted: boolean;
  dimmed: boolean;
  onToggleHighlight: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `pool:${doctor.id}`,
    data: { type: "pool", doctorId: doctor.id },
  });

  const total = stat?.total ?? 0;
  const overQuota = doctor.max_shifts != null && total > doctor.max_shifts;
  const underQuota = doctor.min_shifts != null && total < doctor.min_shifts;

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onToggleHighlight}
      className={cn(
        "jadwal-chip flex cursor-grab items-center gap-2 rounded-md border px-2 py-1.5 transition active:cursor-grabbing",
        highlighted
          ? "border-primary bg-primary-lighter/50"
          : "border-gray-200 bg-gray-0 hover:border-gray-400",
        dimmed && "opacity-40",
        isDragging && "opacity-30"
      )}
    >
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
        style={{ backgroundColor: doctor.color }}
      />
      <div className="min-w-0 flex-1">
        <Text className="truncate text-xs font-medium text-gray-900">
          {doctor.short_name || doctor.name}
        </Text>
        {doctor.code && (
          <Text className="text-[10px] text-gray-500">{doctor.code}</Text>
        )}
      </div>
      <Badge
        size="sm"
        variant="flat"
        color={overQuota ? "danger" : underQuota ? "warning" : "secondary"}
        className="shrink-0 text-[10px]"
      >
        {total}
      </Badge>
    </div>
  );
}

export default function DoctorPool({
  doctors,
  stats,
  highlightDoctorId,
  onHighlight,
}: {
  doctors: Doctor[];
  stats: DoctorStat[];
  highlightDoctorId: string | null;
  onHighlight: (id: string | null) => void;
}) {
  const [search, setSearch] = useState("");

  const statById = useMemo(
    () => new Map(stats.map((s) => [s.doctorId, s])),
    [stats]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const active = doctors.filter((d) => d.active);
    if (!q) return active;
    return active.filter((d) =>
      [d.name, d.short_name, d.code]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [doctors, search]);

  return (
    // panel dibuat setinggi layar dan lengket, supaya kotak sampah
    // tidak pernah jatuh di luar viewport saat menyeret
    <div className="sticky top-2 flex max-h-[calc(100vh-260px)] flex-col rounded-lg border border-gray-200 bg-gray-0 p-3">
      <div className="mb-3 flex shrink-0 items-center justify-between">
        <Text className="text-sm font-semibold text-gray-900">Dokter</Text>
        {highlightDoctorId && (
          <button
            type="button"
            onClick={() => onHighlight(null)}
            className="text-xs text-primary hover:underline"
          >
            hapus sorotan
          </button>
        )}
      </div>

      <Input
        type="search"
        size="sm"
        placeholder="Cari dokter…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        prefix={<PiMagnifyingGlassBold className="h-3.5 w-3.5" />}
        className="mb-3 shrink-0"
      />

      <div
        className="jadwal-scroll min-h-[120px] flex-1 space-y-1.5 overflow-y-auto pe-1"
      >
        {filtered.map((doctor) => (
          <PoolItem
            key={doctor.id}
            doctor={doctor}
            stat={statById.get(doctor.id)}
            highlighted={highlightDoctorId === doctor.id}
            dimmed={
              highlightDoctorId !== null && highlightDoctorId !== doctor.id
            }
            onToggleHighlight={() =>
              onHighlight(highlightDoctorId === doctor.id ? null : doctor.id)
            }
          />
        ))}
      </div>

      <Text className="mt-3 shrink-0 text-[11px] leading-snug text-gray-500">
        Seret ke sel untuk menugaskan · klik untuk menyorot jadwalnya · angka
        = total shift bulan ini. Untuk menghapus, arahkan kursor ke nama pada
        jadwal lalu klik tanda ×.
      </Text>
    </div>
  );
}
