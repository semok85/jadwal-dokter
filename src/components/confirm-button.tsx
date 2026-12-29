"use client";

import { useState, useTransition } from "react";
import { Button, Modal, Text, Title } from "rizzui";

export default function ConfirmButton({
  title = "Hapus data ini?",
  description = "Tindakan ini tidak dapat dibatalkan.",
  confirmLabel = "Ya, hapus",
  onConfirm,
  trigger,
}: {
  title?: string;
  description?: string;
  confirmLabel?: string;
  onConfirm: () => Promise<unknown> | unknown;
  /** dipanggil dengan fungsi pembuka dialog */
  trigger: (open: () => void) => React.ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <>
      {trigger(() => setOpen(true))}

      <Modal isOpen={isOpen} onClose={() => setOpen(false)} size="sm">
        <div className="p-6">
          <Title as="h5" className="mb-1.5">
            {title}
          </Title>
          <Text className="text-gray-500">{description}</Text>

          <div className="mt-6 flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              color="danger"
              isLoading={pending}
              onClick={() =>
                startTransition(async () => {
                  await onConfirm();
                  setOpen(false);
                })
              }
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
