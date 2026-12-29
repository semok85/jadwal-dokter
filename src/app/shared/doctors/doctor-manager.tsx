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
  Switch,
  Table,
  Text,
  Textarea,
  Title,
  Tooltip,
} from "rizzui";
import {
  PiArrowDownBold,
  PiArrowUpBold,
  PiMagnifyingGlassBold,
  PiPencilSimpleBold,
  PiPlusBold,
  PiTrashBold,
} from "react-icons/pi";
import type { Doctor } from "@/db/types";
import { DOCTOR_COLOR_PRESETS } from "@/lib/colors";
import ColorPickerField from "@/components/color-picker-field";
import ConfirmButton from "@/components/confirm-button";
import {
  deleteDoctor,
  reorderDoctors,
  saveDoctor,
  toggleDoctorActive,
} from "@/server/actions/doctors";

type FormState = {
  id?: string;
  name: string;
  code: string;
  short_name: string;
  color: string;
  phone: string;
  active: boolean;
  max_shifts: string;
  min_shifts: string;
  notes: string;
};

const emptyForm = (color: string): FormState => ({
  name: "",
  code: "",
  short_name: "",
  color,
  phone: "",
  active: true,
  max_shifts: "",
  min_shifts: "",
  notes: "",
});

export default function DoctorManager({ doctors }: { doctors: Doctor[] }) {
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter((d) =>
      [d.name, d.code, d.short_name, d.phone]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [doctors, search]);

  function openCreate() {
    const color =
      DOCTOR_COLOR_PRESETS[doctors.length % DOCTOR_COLOR_PRESETS.length];
    setForm(emptyForm(color));
  }

  function openEdit(doctor: Doctor) {
    setForm({
      id: doctor.id,
      name: doctor.name,
      code: doctor.code ?? "",
      short_name: doctor.short_name ?? "",
      color: doctor.color,
      phone: doctor.phone ?? "",
      active: doctor.active === 1,
      max_shifts: doctor.max_shifts != null ? String(doctor.max_shifts) : "",
      min_shifts: doctor.min_shifts != null ? String(doctor.min_shifts) : "",
      notes: doctor.notes ?? "",
    });
  }

  function submit() {
    if (!form) return;
    if (!form.name.trim()) {
      toast.error("Nama dokter wajib diisi");
      return;
    }
    startTransition(async () => {
      await saveDoctor({
        id: form.id,
        name: form.name,
        code: form.code,
        short_name: form.short_name,
        color: form.color,
        phone: form.phone,
        active: form.active,
        max_shifts: form.max_shifts ? Number(form.max_shifts) : null,
        min_shifts: form.min_shifts ? Number(form.min_shifts) : null,
        notes: form.notes,
      });
      toast.success(form.id ? "Data dokter diperbarui" : "Dokter ditambahkan");
      setForm(null);
    });
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...doctors];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    startTransition(async () => {
      await reorderDoctors(next.map((d) => d.id));
    });
  }

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          type="search"
          placeholder="Cari nama, kode, atau nomor telepon…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          prefix={<PiMagnifyingGlassBold className="h-4 w-4" />}
          className="w-full sm:max-w-sm"
          clearable
          onClear={() => setSearch("")}
        />
        <Button onClick={openCreate}>
          <PiPlusBold className="me-1.5 h-4 w-4" /> Tambah Dokter
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-0">
        <div className="overflow-x-auto">
          <Table variant="minimal" className="min-w-[900px]">
            <Table.Header>
              <Table.Row>
                <Table.Head className="w-14">#</Table.Head>
                <Table.Head>Nama Dokter</Table.Head>
                <Table.Head className="w-32">Panggilan</Table.Head>
                <Table.Head className="w-40">Telepon</Table.Head>
                <Table.Head className="w-32">Kuota / bln</Table.Head>
                <Table.Head className="w-28">Status</Table.Head>
                <Table.Head className="w-36 text-right">Aksi</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {filtered.map((doctor) => {
                const index = doctors.findIndex((d) => d.id === doctor.id);
                return (
                  <Table.Row key={doctor.id}>
                    <Table.Cell className="text-gray-500">
                      {index + 1}
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-7 w-7 shrink-0 rounded-full border border-black/10"
                          style={{ backgroundColor: doctor.color }}
                        />
                        <div className="min-w-0">
                          <Text className="truncate font-medium text-gray-900">
                            {doctor.name}
                          </Text>
                          {doctor.code && (
                            <Text className="text-xs text-gray-500">
                              Kode {doctor.code}
                            </Text>
                          )}
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>{doctor.short_name || "—"}</Table.Cell>
                    <Table.Cell>{doctor.phone || "—"}</Table.Cell>
                    <Table.Cell>
                      {doctor.min_shifts == null && doctor.max_shifts == null
                        ? "Bebas"
                        : `${doctor.min_shifts ?? "-"} – ${doctor.max_shifts ?? "-"}`}
                    </Table.Cell>
                    <Table.Cell>
                      <Switch
                        size="sm"
                        checked={doctor.active === 1}
                        onChange={(e) =>
                          startTransition(async () => {
                            await toggleDoctorActive(
                              doctor.id,
                              e.target.checked
                            );
                          })
                        }
                        label={doctor.active === 1 ? "Aktif" : "Nonaktif"}
                        labelClassName="text-xs"
                      />
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip content="Naikkan urutan" placement="top">
                          <ActionIcon
                            size="sm"
                            variant="outline"
                            onClick={() => move(index, -1)}
                          >
                            <PiArrowUpBold className="h-3.5 w-3.5" />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip content="Turunkan urutan" placement="top">
                          <ActionIcon
                            size="sm"
                            variant="outline"
                            onClick={() => move(index, 1)}
                          >
                            <PiArrowDownBold className="h-3.5 w-3.5" />
                          </ActionIcon>
                        </Tooltip>
                        <ActionIcon
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(doctor)}
                        >
                          <PiPencilSimpleBold className="h-3.5 w-3.5" />
                        </ActionIcon>
                        <ConfirmButton
                          title={`Hapus ${doctor.name}?`}
                          description="Semua penugasan jadwal dan permintaan dokter ini akan ikut terhapus."
                          onConfirm={async () => {
                            await deleteDoctor(doctor.id);
                            toast.success("Dokter dihapus");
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
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table>
        </div>

        {filtered.length === 0 && (
          <Empty
            text="Belum ada dokter"
            className="py-12"
            textClassName="text-gray-500"
          />
        )}
      </div>

      <Modal isOpen={form !== null} onClose={() => setForm(null)} size="lg">
        {form && (
          <div className="p-6">
            <Title as="h4" className="mb-5">
              {form.id ? "Ubah Data Dokter" : "Tambah Dokter"}
            </Title>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Nama lengkap"
                placeholder="dr. Nama Lengkap"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="sm:col-span-2"
              />
              <Input
                label="Kode dokter"
                placeholder="262"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
              <Input
                label="Nama panggilan"
                placeholder="Dipakai di grid jadwal"
                value={form.short_name}
                onChange={(e) =>
                  setForm({ ...form, short_name: e.target.value })
                }
              />
              <Input
                label="Nomor telepon"
                placeholder="08xxxxxxxxxx"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <ColorPickerField
                label="Warna penanda"
                value={form.color}
                onChange={(color) => setForm({ ...form, color })}
                presets={DOCTOR_COLOR_PRESETS}
              />
              <Input
                type="number"
                label="Minimal shift / bulan"
                placeholder="kosongkan bila bebas"
                value={form.min_shifts}
                onChange={(e) =>
                  setForm({ ...form, min_shifts: e.target.value })
                }
              />
              <Input
                type="number"
                label="Maksimal shift / bulan"
                placeholder="kosongkan bila bebas"
                value={form.max_shifts}
                onChange={(e) =>
                  setForm({ ...form, max_shifts: e.target.value })
                }
              />
              <Textarea
                label="Catatan"
                placeholder="Catatan internal, mis. preferensi umum"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="sm:col-span-2"
              />
              <div className="sm:col-span-2">
                <Switch
                  checked={form.active}
                  onChange={(e) =>
                    setForm({ ...form, active: e.target.checked })
                  }
                  label="Dokter aktif (ikut dijadwalkan)"
                />
              </div>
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

      <div className="mt-3 flex items-center gap-2">
        <Badge variant="flat" color="secondary">
          {doctors.filter((d) => d.active).length} aktif
        </Badge>
        <Badge variant="flat">{doctors.length} total dokter</Badge>
      </div>
    </>
  );
}
