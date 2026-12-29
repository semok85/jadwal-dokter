"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import toast from "react-hot-toast";
import {
  ActionIcon,
  Badge,
  Button,
  Empty,
  Input,
  Modal,
  Text,
  Title,
  Tooltip,
} from "rizzui";
import SelectField from "@/components/select-field";
import {
  PiArrowRightBold,
  PiCalendarPlusBold,
  PiCopySimpleBold,
  PiPrinterBold,
  PiTrashBold,
} from "react-icons/pi";
import type { Schedule } from "@/db/types";
import { routes } from "@/config/routes";
import { MONTH_NAMES, currentYearMonth, formatMonthLabel } from "@/lib/date";
import ConfirmButton from "@/components/confirm-button";
import {
  createSchedule,
  deleteSchedule,
  duplicateSchedule,
} from "@/server/actions/schedules";

export default function ScheduleList({
  schedules,
  counts,
}: {
  schedules: Schedule[];
  counts: Record<string, number>;
}) {
  const router = useRouter();
  const now = currentYearMonth();
  const [pending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [duplicateFor, setDuplicateFor] = useState<Schedule | null>(null);

  const [draft, setDraft] = useState({
    year: now.year,
    month: now.month,
    title: "",
    copyFrom: "",
  });
  const [dupTarget, setDupTarget] = useState({
    year: now.year,
    month: now.month,
  });

  const yearOptions = [now.year - 1, now.year, now.year + 1].map((y) => ({
    value: String(y),
    label: String(y),
  }));
  const monthOptions = MONTH_NAMES.map((m, i) => ({
    value: String(i + 1),
    label: m,
  }));

  function submitCreate() {
    startTransition(async () => {
      const res = await createSchedule({
        year: draft.year,
        month: draft.month,
        title: draft.title,
        copyFromScheduleId: draft.copyFrom || null,
      });
      toast.success("Jadwal dibuat");
      setCreateOpen(false);
      router.push(routes.schedule(res.id));
    });
  }

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <Text className="text-sm text-gray-500">
          {schedules.length} jadwal tersimpan
        </Text>
        <Button onClick={() => setCreateOpen(true)}>
          <PiCalendarPlusBold className="me-1.5 h-4 w-4" /> Buat Jadwal Bulan
          Baru
        </Button>
      </div>

      {schedules.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-gray-0">
          <Empty
            text="Belum ada jadwal. Mulai dengan membuat jadwal bulan baru."
            className="py-16"
            textClassName="text-gray-500"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {schedules.map((schedule) => (
            <div
              key={schedule.id}
              className="group flex flex-col rounded-lg border border-gray-200 bg-gray-0 p-5 transition hover:border-gray-400 hover:shadow-sm"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Text className="text-xs uppercase tracking-wide text-gray-500">
                    {formatMonthLabel(schedule.year, schedule.month)}
                  </Text>
                  <Title as="h5" className="mt-0.5 truncate">
                    {schedule.title}
                  </Title>
                </div>
                <Badge
                  variant="flat"
                  size="sm"
                  color={schedule.status === "published" ? "success" : "warning"}
                >
                  {schedule.status === "published" ? "Terbit" : "Draft"}
                </Badge>
              </div>

              <Text className="text-sm text-gray-500">
                {counts[schedule.id] ?? 0} penugasan jaga
              </Text>
              {schedule.note && (
                <Text className="mt-1 line-clamp-2 text-xs text-gray-500">
                  {schedule.note}
                </Text>
              )}

              <div className="mt-4 flex items-center gap-1.5 border-t border-gray-100 pt-4">
                <Button
                  as="span"
                  size="sm"
                  className="me-auto cursor-pointer"
                  onClick={() => router.push(routes.schedule(schedule.id))}
                >
                  Buka <PiArrowRightBold className="ms-1.5 h-3.5 w-3.5" />
                </Button>

                <Tooltip content="Cetak / PDF" placement="top">
                  <Link href={routes.schedulePrint(schedule.id)} target="_blank">
                    <ActionIcon size="sm" variant="outline">
                      <PiPrinterBold className="h-3.5 w-3.5" />
                    </ActionIcon>
                  </Link>
                </Tooltip>

                <Tooltip content="Duplikat ke bulan lain" placement="top">
                  <ActionIcon
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDuplicateFor(schedule);
                      setDupTarget(
                        schedule.month === 12
                          ? { year: schedule.year + 1, month: 1 }
                          : { year: schedule.year, month: schedule.month + 1 }
                      );
                    }}
                  >
                    <PiCopySimpleBold className="h-3.5 w-3.5" />
                  </ActionIcon>
                </Tooltip>

                <ConfirmButton
                  title={`Hapus ${schedule.title}?`}
                  description="Seluruh penugasan pada jadwal ini akan terhapus."
                  onConfirm={async () => {
                    await deleteSchedule(schedule.id);
                    toast.success("Jadwal dihapus");
                  }}
                  trigger={(open) => (
                    <ActionIcon
                      size="sm"
                      variant="outline"
                      color="danger"
                      onClick={open}
                    >
                      <PiTrashBold className="h-3.5 w-3.5" />
                    </ActionIcon>
                  )}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* buat jadwal baru */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} size="md">
        <div className="p-6">
          <Title as="h4" className="mb-5">
            Buat Jadwal Bulan Baru
          </Title>

          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Bulan"
              options={monthOptions}
              value={String(draft.month)}
              onChange={(value: string) =>
                setDraft({ ...draft, month: Number(value) })
              }
            />
            <SelectField
              label="Tahun"
              options={yearOptions}
              value={String(draft.year)}
              onChange={(value: string) =>
                setDraft({ ...draft, year: Number(value) })
              }
            />
            <Input
              label="Judul jadwal"
              placeholder={`Jadwal Jaga ${formatMonthLabel(draft.year, draft.month)}`}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="col-span-2"
            />
            <SelectField
              label="Salin isi dari jadwal"
              options={[
                { value: "", label: "Mulai dari kosong" },
                ...schedules.map((s) => ({
                  value: s.id,
                  label: `${s.title} (${formatMonthLabel(s.year, s.month)})`,
                })),
              ]}
              value={draft.copyFrom}
              onChange={(value: string) =>
                setDraft({ ...draft, copyFrom: value })
              }
              className="col-span-2"
              helperText="Tanggal ke-N bulan sumber akan disalin ke tanggal ke-N bulan baru."
            />
          </div>

          <div className="mt-6 flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button isLoading={pending} onClick={submitCreate}>
              Buat &amp; Buka
            </Button>
          </div>
        </div>
      </Modal>

      {/* duplikat */}
      <Modal
        isOpen={duplicateFor !== null}
        onClose={() => setDuplicateFor(null)}
        size="sm"
      >
        {duplicateFor && (
          <div className="p-6">
            <Title as="h5" className="mb-1.5">
              Duplikat jadwal
            </Title>
            <Text className="mb-5 text-gray-500">
              Menyalin “{duplicateFor.title}” ke bulan tujuan.
            </Text>

            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Bulan tujuan"
                options={monthOptions}
                value={String(dupTarget.month)}
                onChange={(value: string) =>
                  setDupTarget({ ...dupTarget, month: Number(value) })
                }
              />
              <SelectField
                label="Tahun tujuan"
                options={yearOptions}
                value={String(dupTarget.year)}
                onChange={(value: string) =>
                  setDupTarget({ ...dupTarget, year: Number(value) })
                }
              />
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setDuplicateFor(null)}>
                Batal
              </Button>
              <Button
                isLoading={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await duplicateSchedule(
                      duplicateFor.id,
                      dupTarget
                    );
                    toast.success("Jadwal diduplikat");
                    setDuplicateFor(null);
                    router.push(routes.schedule(res.id));
                  })
                }
              >
                Duplikat
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
