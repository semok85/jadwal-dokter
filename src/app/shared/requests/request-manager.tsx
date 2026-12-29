"use client";

import { useMemo, useState, useTransition } from "react";
import toast from "react-hot-toast";
import {
  ActionIcon,
  Badge,
  Button,
  Empty,
  Input,
  Modal,
  Table,
  Text,
  Textarea,
  Title,
} from "rizzui";
import SelectField from "@/components/select-field";
import {
  PiCopySimpleBold,
  PiInfoBold,
  PiPencilSimpleBold,
  PiPlusBold,
  PiTrashBold,
} from "react-icons/pi";
import type { Doctor, DoctorRequest, ShiftType } from "@/db/types";
import type { RequestKind, RequestScope } from "@/db/types";
import { describeRequest, parseRequests } from "@/lib/constraints";
import {
  DAY_NAMES,
  MONTH_NAMES,
  daysInMonth,
  formatMonthLabel,
} from "@/lib/date";
import cn from "@/utils/class-names";
import ConfirmButton from "@/components/confirm-button";
import {
  copyRequestsToMonth,
  deleteRequest,
  saveRequest,
} from "@/server/actions/requests";

const KIND_OPTIONS: Array<{ value: RequestKind; label: string }> = [
  { value: "unavailable", label: "Tidak bisa jaga" },
  { value: "shift_block", label: "Tidak bisa sesi tertentu" },
  { value: "shift_only", label: "Hanya bisa sesi tertentu" },
  { value: "preferred", label: "Lebih memilih sesi tertentu" },
];

const SCOPE_OPTIONS: Array<{ value: RequestScope; label: string }> = [
  { value: "dates", label: "Tanggal tertentu" },
  { value: "range", label: "Rentang tanggal" },
  { value: "weekday", label: "Hari dalam seminggu" },
  { value: "month", label: "Sepanjang bulan" },
];

const SEVERITY_OPTIONS: Array<{ value: "hard" | "soft"; label: string }> = [
  { value: "hard", label: "Wajib dipatuhi" },
  { value: "soft", label: "Sebaiknya (boleh dilanggar)" },
];

const KIND_COLOR: Record<RequestKind, "danger" | "warning" | "info" | "success"> =
  {
    unavailable: "danger",
    shift_block: "warning",
    shift_only: "info",
    preferred: "success",
  };

type FormState = {
  id?: string;
  doctor_id: string;
  permanent: boolean;
  year: number;
  month: number;
  kind: RequestKind;
  scope: RequestScope;
  dates: number[];
  start_date: string;
  end_date: string;
  weekday: number;
  shift_groups: string[];
  severity: "hard" | "soft";
  note: string;
};

export default function RequestManager({
  doctors,
  requests,
  shifts,
  defaultYear,
  defaultMonth,
}: {
  doctors: Doctor[];
  requests: DoctorRequest[];
  shifts: ShiftType[];
  defaultYear: number;
  defaultMonth: number;
}) {
  const [year, setYear] = useState(defaultYear);
  const [month, setMonth] = useState(defaultMonth);
  const [form, setForm] = useState<FormState | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copySource, setCopySource] = useState({
    year: defaultMonth === 1 ? defaultYear - 1 : defaultYear,
    month: defaultMonth === 1 ? 12 : defaultMonth - 1,
  });
  const [pending, startTransition] = useTransition();

  const groups = useMemo(
    () =>
      Array.from(
        new Set(
          shifts.filter((s) => s.kind === "duty").map((s) => s.group_name)
        )
      ),
    [shifts]
  );

  const parsed = useMemo(() => parseRequests(requests), [requests]);

  const visible = useMemo(
    () =>
      parsed.filter(
        (r) =>
          (r.year === year && r.month === month) ||
          (r.year == null && r.month == null)
      ),
    [parsed, year, month]
  );

  const byDoctor = useMemo(() => {
    const map = new Map<string, typeof visible>();
    for (const r of visible) {
      const list = map.get(r.doctor_id) ?? [];
      list.push(r);
      map.set(r.doctor_id, list);
    }
    return map;
  }, [visible]);

  const doctorName = (id: string) => {
    const doctor = doctors.find((d) => d.id === id);
    return doctor?.name ?? "Dokter tidak dikenal";
  };

  function openCreate() {
    setForm({
      doctor_id: doctors[0]?.id ?? "",
      permanent: false,
      year,
      month,
      kind: "unavailable",
      scope: "dates",
      dates: [],
      start_date: "",
      end_date: "",
      weekday: 0,
      shift_groups: [],
      severity: "hard",
      note: "",
    });
  }

  function openEdit(request: (typeof visible)[number]) {
    setForm({
      id: request.id,
      doctor_id: request.doctor_id,
      permanent: request.year == null,
      year: request.year ?? year,
      month: request.month ?? month,
      kind: request.kind,
      scope: request.scope,
      dates: request.dates.map((d) => (d.includes("-") ? Number(d.slice(8)) : Number(d))),
      start_date: request.start_date ?? "",
      end_date: request.end_date ?? "",
      weekday: request.weekday ?? 0,
      shift_groups: request.shift_groups,
      severity: request.severity,
      note: request.note ?? "",
    });
  }

  function submit() {
    if (!form) return;
    if (!form.doctor_id) {
      toast.error("Pilih dokter terlebih dahulu");
      return;
    }
    if (form.scope === "dates" && form.dates.length === 0) {
      toast.error("Pilih minimal satu tanggal");
      return;
    }
    if (form.scope === "range" && (!form.start_date || !form.end_date)) {
      toast.error("Isi tanggal mulai dan selesai");
      return;
    }
    if (form.kind !== "unavailable" && form.shift_groups.length === 0) {
      toast.error("Pilih minimal satu kelompok sesi");
      return;
    }

    startTransition(async () => {
      await saveRequest({
        id: form.id,
        doctor_id: form.doctor_id,
        year: form.permanent ? null : form.year,
        month: form.permanent ? null : form.month,
        kind: form.kind,
        scope: form.scope,
        dates: form.dates,
        start_date: form.start_date,
        end_date: form.end_date,
        weekday: form.weekday,
        shift_groups: form.kind === "unavailable" ? [] : form.shift_groups,
        severity: form.severity,
        note: form.note,
      });
      toast.success(form.id ? "Permintaan diperbarui" : "Permintaan ditambahkan");
      setForm(null);
    });
  }

  const yearOptions = [defaultYear - 1, defaultYear, defaultYear + 1].map(
    (y) => ({ value: String(y), label: String(y) })
  );
  const monthOptions = MONTH_NAMES.map((m, i) => ({
    value: String(i + 1),
    label: m,
  }));

  const totalDays = form
    ? daysInMonth(form.permanent ? 2024 : form.year, form.permanent ? 1 : form.month)
    : 31;

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-0 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <SelectField
            label="Bulan"
            options={monthOptions}
            value={String(month)}
            onChange={(value: string) => setMonth(Number(value))}
            className="w-40"
          />
          <SelectField
            label="Tahun"
            options={yearOptions}
            value={String(year)}
            onChange={(value: string) => setYear(Number(value))}
            className="w-28"
          />
          <Badge variant="flat" color="secondary" className="mb-1.5">
            {visible.length} aturan aktif
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={() => setCopyOpen(true)}>
            <PiCopySimpleBold className="me-1.5 h-4 w-4" /> Salin dari bulan lain
          </Button>
          <Button onClick={openCreate}>
            <PiPlusBold className="me-1.5 h-4 w-4" /> Tambah Permintaan
          </Button>
        </div>
      </div>

      {byDoctor.size === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-gray-0">
          <Empty
            text={`Belum ada permintaan untuk ${formatMonthLabel(year, month)}`}
            className="py-16"
            textClassName="text-gray-500"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {doctors
            .filter((d) => byDoctor.has(d.id))
            .map((doctor) => (
              <div
                key={doctor.id}
                className="overflow-hidden rounded-lg border border-gray-200 bg-gray-0"
              >
                <div className="flex items-center gap-2.5 border-b border-gray-200 px-4 py-3">
                  <span
                    className="h-6 w-6 shrink-0 rounded-full border border-black/10"
                    style={{ backgroundColor: doctor.color }}
                  />
                  <Text className="font-semibold text-gray-900">
                    {doctor.name}
                  </Text>
                  <Badge variant="flat" size="sm" className="ms-auto">
                    {byDoctor.get(doctor.id)?.length} aturan
                  </Badge>
                </div>

                <Table variant="minimal">
                  <Table.Body>
                    {byDoctor.get(doctor.id)?.map((request) => (
                      <Table.Row key={request.id}>
                        <Table.Cell className="py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              size="sm"
                              variant="flat"
                              color={KIND_COLOR[request.kind]}
                            >
                              {describeRequest(request, DAY_NAMES)}
                            </Badge>
                            {request.severity === "soft" && (
                              <Badge size="sm" variant="outline">
                                opsional
                              </Badge>
                            )}
                            {request.year == null && (
                              <Badge size="sm" variant="outline" color="info">
                                permanen
                              </Badge>
                            )}
                          </div>
                          {request.note && (
                            <Text className="mt-1 text-xs text-gray-500">
                              {request.note}
                            </Text>
                          )}
                        </Table.Cell>
                        <Table.Cell className="w-20 py-2.5 text-right">
                          <div className="flex justify-end gap-1">
                            <ActionIcon
                              size="sm"
                              variant="text"
                              onClick={() => openEdit(request)}
                            >
                              <PiPencilSimpleBold className="h-3.5 w-3.5" />
                            </ActionIcon>
                            <ConfirmButton
                              title="Hapus permintaan ini?"
                              onConfirm={async () => {
                                await deleteRequest(request.id);
                                toast.success("Permintaan dihapus");
                              }}
                              trigger={(open) => (
                                <ActionIcon
                                  size="sm"
                                  variant="text"
                                  color="danger"
                                  onClick={open}
                                >
                                  <PiTrashBold className="h-3.5 w-3.5" />
                                </ActionIcon>
                              )}
                            />
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table>
              </div>
            ))}
        </div>
      )}

      {/* ---------- Form permintaan ---------- */}
      <Modal isOpen={form !== null} onClose={() => setForm(null)} size="lg">
        {form && (
          <div className="p-6">
            <Title as="h4" className="mb-5">
              {form.id ? "Ubah Permintaan" : "Tambah Permintaan Jaga"}
            </Title>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label="Dokter"
                options={doctors.map((d) => ({ value: d.id, label: d.name }))}
                value={form.doctor_id}
                onChange={(value: string) =>
                  setForm({ ...form, doctor_id: value })
                }
                searchable
                className="sm:col-span-2"
              />

              <SelectField
                label="Jenis aturan"
                options={KIND_OPTIONS}
                value={form.kind}
                onChange={(value: RequestKind) =>
                  setForm({ ...form, kind: value })
                }
              />

              <SelectField
                label="Berlaku untuk"
                options={SCOPE_OPTIONS}
                value={form.scope}
                onChange={(value: RequestScope) =>
                  setForm({ ...form, scope: value })
                }
              />

              {form.scope === "dates" && (
                <div className="sm:col-span-2">
                  <Text className="mb-2 text-sm font-medium text-gray-900">
                    Pilih tanggal
                  </Text>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: totalDays }, (_, i) => i + 1).map(
                      (day) => {
                        const selected = form.dates.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                dates: selected
                                  ? form.dates.filter((d) => d !== day)
                                  : [...form.dates, day].sort((a, b) => a - b),
                              })
                            }
                            className={cn(
                              "h-8 w-8 rounded-md border text-xs font-medium transition",
                              selected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-gray-200 bg-gray-0 text-gray-600 hover:border-gray-400"
                            )}
                          >
                            {day}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              {form.scope === "range" && (
                <>
                  <Input
                    type="date"
                    label="Tanggal mulai"
                    value={form.start_date}
                    onChange={(e) =>
                      setForm({ ...form, start_date: e.target.value })
                    }
                  />
                  <Input
                    type="date"
                    label="Tanggal selesai"
                    value={form.end_date}
                    onChange={(e) =>
                      setForm({ ...form, end_date: e.target.value })
                    }
                  />
                </>
              )}

              {form.scope === "weekday" && (
                <SelectField
                  label="Hari"
                  options={DAY_NAMES.map((d, i) => ({
                    value: String(i),
                    label: d,
                  }))}
                  value={String(form.weekday)}
                  onChange={(value: string) =>
                    setForm({ ...form, weekday: Number(value) })
                  }
                />
              )}

              {form.kind !== "unavailable" && (
                <div className="sm:col-span-2">
                  <Text className="mb-2 text-sm font-medium text-gray-900">
                    Kelompok sesi terkait
                  </Text>
                  <div className="flex flex-wrap gap-2">
                    {groups.map((group) => {
                      const selected = form.shift_groups.includes(group);
                      return (
                        <button
                          key={group}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              shift_groups: selected
                                ? form.shift_groups.filter((g) => g !== group)
                                : [...form.shift_groups, group],
                            })
                          }
                          className={cn(
                            "rounded-md border px-3 py-1.5 text-sm font-medium transition",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-gray-200 bg-gray-0 text-gray-600 hover:border-gray-400"
                          )}
                        >
                          {group}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <SelectField
                label="Sifat aturan"
                options={SEVERITY_OPTIONS}
                value={form.severity}
                onChange={(value: "hard" | "soft") =>
                  setForm({ ...form, severity: value })
                }
              />

              <SelectField
                label="Masa berlaku"
                options={[
                  { value: "month", label: `Hanya ${formatMonthLabel(form.year, form.month)}` },
                  { value: "permanent", label: "Permanen (setiap bulan)" },
                ]}
                value={form.permanent ? "permanent" : "month"}
                onChange={(value: string) =>
                  setForm({ ...form, permanent: value === "permanent" })
                }
              />

              <Textarea
                label="Catatan / alasan"
                placeholder="mis. Acara keluarga, umroh, anak les"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="sm:col-span-2"
              />
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-md bg-gray-100 p-3 text-xs text-gray-600">
              <PiInfoBold className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Aturan bersifat <b>wajib</b> akan mencegah dokter terpilih saat
                penyusunan otomatis dan memunculkan peringatan merah bila
                dipaksakan lewat drag &amp; drop.
              </span>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setForm(null)}>
                Batal
              </Button>
              <Button isLoading={pending} onClick={submit}>
                Simpan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- Salin dari bulan lain ---------- */}
      <Modal isOpen={copyOpen} onClose={() => setCopyOpen(false)} size="sm">
        <div className="p-6">
          <Title as="h5" className="mb-1.5">
            Salin permintaan
          </Title>
          <Text className="mb-5 text-gray-500">
            Menyalin seluruh aturan dari bulan sumber ke{" "}
            {formatMonthLabel(year, month)}.
          </Text>

          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Bulan sumber"
              options={monthOptions}
              value={String(copySource.month)}
              onChange={(value: string) =>
                setCopySource({ ...copySource, month: Number(value) })
              }
            />
            <SelectField
              label="Tahun sumber"
              options={yearOptions}
              value={String(copySource.year)}
              onChange={(value: string) =>
                setCopySource({ ...copySource, year: Number(value) })
              }
            />
          </div>

          <div className="mt-6 flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setCopyOpen(false)}>
              Batal
            </Button>
            <Button
              isLoading={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await copyRequestsToMonth(copySource, {
                    year,
                    month,
                  });
                  toast.success(`${res.count} permintaan disalin`);
                  setCopyOpen(false);
                })
              }
            >
              Salin
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
