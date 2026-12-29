"use client";

import { useState, useTransition } from "react";
import toast from "react-hot-toast";
import {
  ActionIcon,
  Badge,
  Button,
  Input,
  Modal,
  Switch,
  Table,
  Text,
  Title,
  Tooltip,
} from "rizzui";
import SelectField from "@/components/select-field";
import {
  PiArrowDownBold,
  PiArrowUpBold,
  PiPencilSimpleBold,
  PiPlusBold,
  PiTrashBold,
} from "react-icons/pi";
import type { ShiftType } from "@/db/types";
import { COLOR_PRESETS, readableTextColor } from "@/lib/colors";
import ColorPickerField from "@/components/color-picker-field";
import ConfirmButton from "@/components/confirm-button";
import {
  deleteShift,
  reorderShifts,
  saveShift,
} from "@/server/actions/shifts";

const GROUP_OPTIONS = [
  { value: "Pagi", label: "Pagi" },
  { value: "Middle", label: "Middle" },
  { value: "Sore", label: "Sore" },
  { value: "Malam", label: "Malam" },
  { value: "Cuti", label: "Cuti / Libur" },
  { value: "Lainnya", label: "Lainnya" },
];

const KIND_OPTIONS: Array<{ value: "duty" | "leave"; label: string }> = [
  { value: "duty", label: "Sesi jaga" },
  { value: "leave", label: "Kolom cuti / keterangan" },
];

type FormState = {
  id?: string;
  name: string;
  group_name: string;
  start_time: string;
  end_time: string;
  bg_color: string;
  text_color: string;
  capacity: string;
  kind: "duty" | "leave";
  active: boolean;
};

const emptyForm: FormState = {
  name: "",
  group_name: "Pagi",
  start_time: "",
  end_time: "",
  bg_color: "#DBEAFE",
  text_color: "#1E3A8A",
  capacity: "1",
  kind: "duty",
  active: true,
};

export default function ShiftManager({ shifts }: { shifts: ShiftType[] }) {
  const [form, setForm] = useState<FormState | null>(null);
  const [pending, startTransition] = useTransition();

  function openEdit(shift: ShiftType) {
    setForm({
      id: shift.id,
      name: shift.name,
      group_name: shift.group_name,
      start_time: shift.start_time ?? "",
      end_time: shift.end_time ?? "",
      bg_color: shift.bg_color,
      text_color: shift.text_color,
      capacity: String(shift.capacity),
      kind: shift.kind,
      active: shift.active === 1,
    });
  }

  function submit() {
    if (!form) return;
    if (!form.name.trim()) {
      toast.error("Nama sesi wajib diisi");
      return;
    }
    startTransition(async () => {
      await saveShift({
        id: form.id,
        name: form.name,
        group_name: form.group_name,
        start_time: form.start_time,
        end_time: form.end_time,
        bg_color: form.bg_color,
        text_color: form.text_color,
        capacity: Number(form.capacity) || 1,
        kind: form.kind,
        active: form.active,
      });
      toast.success(form.id ? "Sesi diperbarui" : "Sesi ditambahkan");
      setForm(null);
    });
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...shifts];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    startTransition(async () => {
      await reorderShifts(next.map((s) => s.id));
    });
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Text className="text-sm text-gray-500">
          Urutan sesi menentukan urutan kolom pada grid jadwal.
        </Text>
        <Button onClick={() => setForm({ ...emptyForm })}>
          <PiPlusBold className="me-1.5 h-4 w-4" /> Tambah Sesi
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-0">
        <div className="overflow-x-auto">
          <Table variant="minimal" className="min-w-[880px]">
            <Table.Header>
              <Table.Row>
                <Table.Head className="w-14">#</Table.Head>
                <Table.Head>Pratinjau kolom</Table.Head>
                <Table.Head className="w-32">Kelompok</Table.Head>
                <Table.Head className="w-36">Jam</Table.Head>
                <Table.Head className="w-28">Kebutuhan</Table.Head>
                <Table.Head className="w-24">Jenis</Table.Head>
                <Table.Head className="w-24">Status</Table.Head>
                <Table.Head className="w-36 text-right">Aksi</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {shifts.map((shift, index) => (
                <Table.Row key={shift.id}>
                  <Table.Cell className="text-gray-500">{index + 1}</Table.Cell>
                  <Table.Cell>
                    <div
                      className="inline-flex min-w-[120px] items-center justify-center rounded-md border border-black/10 px-3 py-1.5 text-sm font-semibold"
                      style={{
                        backgroundColor: shift.bg_color,
                        color: shift.text_color,
                      }}
                    >
                      {shift.name}
                    </div>
                  </Table.Cell>
                  <Table.Cell>{shift.group_name}</Table.Cell>
                  <Table.Cell>
                    {shift.start_time && shift.end_time
                      ? `${shift.start_time} – ${shift.end_time}`
                      : "—"}
                  </Table.Cell>
                  <Table.Cell>{shift.capacity} dokter</Table.Cell>
                  <Table.Cell>
                    <Badge
                      variant="flat"
                      color={shift.kind === "duty" ? "primary" : "warning"}
                      size="sm"
                    >
                      {shift.kind === "duty" ? "Jaga" : "Cuti"}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge
                      variant="flat"
                      color={shift.active ? "success" : "secondary"}
                      size="sm"
                    >
                      {shift.active ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center justify-end gap-1">
                      <Tooltip content="Geser ke kiri" placement="top">
                        <ActionIcon
                          size="sm"
                          variant="outline"
                          onClick={() => move(index, -1)}
                        >
                          <PiArrowUpBold className="h-3.5 w-3.5" />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip content="Geser ke kanan" placement="top">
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
                        onClick={() => openEdit(shift)}
                      >
                        <PiPencilSimpleBold className="h-3.5 w-3.5" />
                      </ActionIcon>
                      <ConfirmButton
                        title={`Hapus sesi ${shift.name}?`}
                        description="Seluruh penugasan pada kolom ini akan ikut terhapus dari semua jadwal."
                        onConfirm={async () => {
                          await deleteShift(shift.id);
                          toast.success("Sesi dihapus");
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
              ))}
            </Table.Body>
          </Table>
        </div>
      </div>

      <Modal isOpen={form !== null} onClose={() => setForm(null)} size="lg">
        {form && (
          <div className="p-6">
            <Title as="h4" className="mb-5">
              {form.id ? "Ubah Sesi Jaga" : "Tambah Sesi Jaga"}
            </Title>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Nama sesi"
                placeholder="Pagi 1"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <SelectField
                label="Kelompok sesi"
                options={GROUP_OPTIONS}
                value={form.group_name}
                onChange={(value: string) =>
                  setForm({ ...form, group_name: value })
                }
                helperText="Dipakai oleh aturan permintaan dokter (mis. “tidak bisa Malam”)."
              />
              <Input
                type="time"
                label="Jam mulai"
                value={form.start_time}
                onChange={(e) =>
                  setForm({ ...form, start_time: e.target.value })
                }
              />
              <Input
                type="time"
                label="Jam selesai"
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              />
              <ColorPickerField
                label="Warna latar kolom"
                value={form.bg_color}
                onChange={(bg_color) =>
                  setForm({
                    ...form,
                    bg_color,
                    text_color: readableTextColor(bg_color),
                  })
                }
                presets={COLOR_PRESETS}
              />
              <ColorPickerField
                label="Warna teks"
                value={form.text_color}
                onChange={(text_color) => setForm({ ...form, text_color })}
              />
              <Input
                type="number"
                min={1}
                label="Jumlah dokter dibutuhkan / hari"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              />
              <SelectField
                label="Jenis kolom"
                options={KIND_OPTIONS}
                value={form.kind}
                onChange={(value: "duty" | "leave") =>
                  setForm({ ...form, kind: value })
                }
                helperText="Kolom cuti tidak dihitung sebagai beban jaga."
              />
              <div className="sm:col-span-2">
                <Switch
                  checked={form.active}
                  onChange={(e) =>
                    setForm({ ...form, active: e.target.checked })
                  }
                  label="Tampilkan kolom ini pada grid jadwal"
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
    </>
  );
}
