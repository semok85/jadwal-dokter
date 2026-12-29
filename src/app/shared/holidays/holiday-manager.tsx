"use client";

import { useMemo, useState, useTransition } from "react";
import toast from "react-hot-toast";
import {
  ActionIcon,
  Button,
  Empty,
  Input,
  Switch,
  Table,
  Text,
} from "rizzui";
import SelectField from "@/components/select-field";
import { PiPlusBold, PiTrashBold } from "react-icons/pi";
import type { Holiday } from "@/db/types";
import { DAY_NAMES, formatDateLabel, weekdayOf } from "@/lib/date";
import ConfirmButton from "@/components/confirm-button";
import { deleteHoliday, saveHoliday } from "@/server/actions/holidays";

export default function HolidayManager({
  holidays,
  years,
}: {
  holidays: Holiday[];
  years: number[];
}) {
  const [year, setYear] = useState<string>(String(years[0]));
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [isNational, setNational] = useState(true);
  const [pending, startTransition] = useTransition();

  const yearOptions = years.map((y) => ({ value: String(y), label: String(y) }));

  const filtered = useMemo(
    () => holidays.filter((h) => h.date.startsWith(year)),
    [holidays, year]
  );

  function submit() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      toast.error("Pilih tanggal terlebih dahulu");
      return;
    }
    if (!name.trim()) {
      toast.error("Nama hari libur wajib diisi");
      return;
    }
    startTransition(async () => {
      await saveHoliday({ date, name, is_national: isNational });
      toast.success("Hari libur disimpan");
      setDate("");
      setName("");
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="rounded-lg border border-gray-200 bg-gray-0 p-5 lg:col-span-1">
        <Text className="mb-4 font-semibold text-gray-900">
          Tambah hari libur
        </Text>
        <div className="space-y-4">
          <Input
            type="date"
            label="Tanggal"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label="Keterangan"
            placeholder="mis. Hari Kemerdekaan RI"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Switch
            checked={isNational}
            onChange={(e) => setNational(e.target.checked)}
            label="Libur nasional"
          />
          <Button className="w-full" isLoading={pending} onClick={submit}>
            <PiPlusBold className="me-1.5 h-4 w-4" /> Simpan
          </Button>
        </div>

        <Text className="mt-4 text-xs text-gray-500">
          Tanggal libur akan ditandai merah pada grid jadwal dan dihitung
          terpisah pada statistik beban dokter.
        </Text>
      </div>

      <div className="lg:col-span-2">
        <div className="mb-4 flex items-center justify-between gap-3">
          <SelectField
            options={yearOptions}
            value={year}
            onChange={(value: string) => setYear(value)}
            className="w-32"
            label=""
          />
          <Text className="text-sm text-gray-500">
            {filtered.length} hari libur di tahun {year}
          </Text>
        </div>

        <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-0">
          <Table variant="minimal">
            <Table.Header>
              <Table.Row>
                <Table.Head>Tanggal</Table.Head>
                <Table.Head className="w-24">Hari</Table.Head>
                <Table.Head>Keterangan</Table.Head>
                <Table.Head className="w-20 text-right">Aksi</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {filtered.map((holiday) => (
                <Table.Row key={holiday.id}>
                  <Table.Cell className="font-medium text-gray-900">
                    {formatDateLabel(holiday.date)}
                  </Table.Cell>
                  <Table.Cell>{DAY_NAMES[weekdayOf(holiday.date)]}</Table.Cell>
                  <Table.Cell>{holiday.name}</Table.Cell>
                  <Table.Cell className="text-right">
                    <ConfirmButton
                      title={`Hapus ${holiday.name}?`}
                      onConfirm={async () => {
                        await deleteHoliday(holiday.id);
                        toast.success("Hari libur dihapus");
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
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>

          {filtered.length === 0 && (
            <Empty
              text={`Belum ada hari libur di tahun ${year}`}
              className="py-12"
              textClassName="text-gray-500"
            />
          )}
        </div>
      </div>
    </div>
  );
}
