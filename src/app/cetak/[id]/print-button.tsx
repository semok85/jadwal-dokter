"use client";

import Link from "next/link";
import { Button } from "rizzui";
import { PiArrowLeftBold, PiPrinterBold } from "react-icons/pi";
import { routes } from "@/config/routes";

export default function PrintButton({ scheduleId }: { scheduleId: string }) {
  return (
    <div className="print-hidden mb-4 flex items-center gap-2.5">
      <Link href={routes.schedule(scheduleId)}>
        <Button variant="outline" size="sm">
          <PiArrowLeftBold className="me-1.5 h-4 w-4" /> Kembali ke editor
        </Button>
      </Link>
      <Button size="sm" onClick={() => window.print()}>
        <PiPrinterBold className="me-1.5 h-4 w-4" /> Cetak / Simpan PDF
      </Button>
    </div>
  );
}
