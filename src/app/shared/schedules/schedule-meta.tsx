"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import toast from "react-hot-toast";
import { ActionIcon, Button, Input, Modal, Textarea, Title, Tooltip } from "rizzui";
import { PiPencilSimpleBold } from "react-icons/pi";
import type { Schedule } from "@/db/types";
import { updateSchedule } from "@/server/actions/schedules";

export default function ScheduleMeta({ schedule }: { schedule: Schedule }) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(false);
  const [title, setTitle] = useState(schedule.title);
  const [note, setNote] = useState(schedule.note ?? "");
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Tooltip content="Ubah judul & catatan jadwal" placement="bottom">
        <ActionIcon variant="outline" size="sm" onClick={() => setOpen(true)}>
          <PiPencilSimpleBold className="h-4 w-4" />
        </ActionIcon>
      </Tooltip>

      <Modal isOpen={isOpen} onClose={() => setOpen(false)} size="md">
        <div className="p-6">
          <Title as="h5" className="mb-5">
            Detail Jadwal
          </Title>

          <div className="space-y-4">
            <Input
              label="Judul jadwal"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Textarea
              label="Catatan umum"
              placeholder="mis. catatan pergantian shift, kesepakatan tim"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="mt-6 flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              isLoading={pending}
              onClick={() =>
                startTransition(async () => {
                  await updateSchedule({
                    id: schedule.id,
                    title,
                    note,
                    year: schedule.year,
                    month: schedule.month,
                    status: schedule.status,
                  });
                  toast.success("Detail jadwal disimpan");
                  setOpen(false);
                  router.refresh();
                })
              }
            >
              Simpan
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
