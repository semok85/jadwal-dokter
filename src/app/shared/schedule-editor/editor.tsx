"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import toast from "react-hot-toast";
import {
  Badge,
  Button,
  Modal,
  Select,
  Switch,
  Text,
  Textarea,
  Title,
  Tooltip,
} from "rizzui";
import {
  PiArrowUUpLeftBold,
  PiBroomBold,
  PiCalendarPlusBold,
  PiCheckCircleBold,
  PiDownloadSimpleBold,
  PiFloppyDiskBold,
  PiMagicWandBold,
  PiPrinterBold,
  PiUmbrellaBold,
} from "react-icons/pi";
import type {
  Doctor,
  DoctorRequest,
  Holiday,
  Schedule,
  ShiftType,
} from "@/db/types";
import {
  checkAssignment,
  groupRequestsByDoctor,
  parseRequests,
} from "@/lib/constraints";
import { formatDateLabel, formatMonthLabel, monthDays } from "@/lib/date";
import { COLOR_PRESETS, readableTextColor } from "@/lib/colors";
import {
  buildStats,
  validateSchedule,
  type EditorAssignment,
  type Issue,
} from "@/lib/validate";
import {
  DEFAULT_AUTOFILL_OPTIONS,
  autoFill,
  deriveLeaveAssignments,
  type AutoFillOptions,
} from "@/lib/autofill";
import {
  buildScheduleCsv,
  buildStatsCsv,
  downloadCsv,
  downloadIcs,
  safeFileName,
  scheduleFileName,
} from "@/lib/export";
import { buildDoctorIcs } from "@/lib/ics";
import { routes } from "@/config/routes";
import cn from "@/utils/class-names";
import ColorPickerField from "@/components/color-picker-field";
import ConfirmButton from "@/components/confirm-button";
import {
  addAssignment,
  addAssignmentsBulk,
  clearAssignments,
  moveAssignment,
  removeAssignment,
  replaceAssignments,
  swapAssignments,
  updateAssignmentDetail,
} from "@/server/actions/assignments";
import { setScheduleStatus } from "@/server/actions/schedules";
import { updateShiftColor } from "@/server/actions/shifts";
import DoctorPool from "./doctor-pool";
import SidePanel from "./side-panel";
import { ScheduleGrid, cellKey, doctorDisplay } from "./grid";

type QuickAddTarget = { date: string; shiftId: string } | null;

/** jumlah langkah yang bisa dibatalkan */
const HISTORY_LIMIT = 30;

/**
 * Server action bisa gagal atau mengembalikan hasil kosong — misalnya ketika
 * bundel klien sudah usang setelah server dev dijalankan ulang, sehingga id
 * action tidak lagi dikenali server.
 *
 * Pemeriksaannya harus dilakukan SEBELUM `setAssignments`, bukan di dalam
 * fungsi pembaruannya: React menjalankan fungsi itu saat render berikutnya,
 * di luar `try/catch` milik `persist`, sehingga kesalahan di sana merusak
 * seluruh halaman alih-alih memunculkan pesan "gagal menyimpan".
 */
function expectResult<T>(result: T | undefined | null, what: string): T {
  if (!result) {
    throw new Error(`Server tidak mengembalikan hasil untuk ${what}`);
  }
  return result;
}

export default function ScheduleEditor({
  schedule,
  shifts,
  doctors,
  initialAssignments,
  contextAssignments = [],
  requests,
  holidays,
}: {
  schedule: Schedule;
  shifts: ShiftType[];
  doctors: Doctor[];
  initialAssignments: EditorAssignment[];
  /** jadwal bulan tetangga, hanya untuk validasi lintas bulan */
  contextAssignments?: EditorAssignment[];
  requests: DoctorRequest[];
  holidays: Holiday[];
}) {
  const router = useRouter();
  const [assignments, setAssignments] =
    useState<EditorAssignment[]>(initialAssignments);
  const [dragging, setDragging] = useState<{
    doctorId: string;
    label: string;
  } | null>(null);
  const [highlightDoctorId, setHighlight] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<EditorAssignment | null>(null);
  const [detailDraft, setDetailDraft] = useState({ note: "", color: "" });
  const [quickAdd, setQuickAdd] = useState<QuickAddTarget>(null);
  const [colorShift, setColorShift] = useState<ShiftType | null>(null);
  const [colorDraft, setColorDraft] = useState({ bg: "", fg: "" });
  const [autoOpen, setAutoOpen] = useState(false);
  const [icsOpen, setIcsOpen] = useState(false);
  /** tumpukan riwayat untuk Undo — berisi salinan jadwal sebelum tiap perubahan */
  const [history, setHistory] = useState<EditorAssignment[][]>([]);
  const [autoOptions, setAutoOptions] = useState<AutoFillOptions>(
    DEFAULT_AUTOFILL_OPTIONS
  );
  const [saving, startSaving] = useTransition();
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---------------- data turunan ---------------- */

  const days = useMemo(
    () => monthDays(schedule.year, schedule.month),
    [schedule.year, schedule.month]
  );
  const activeShifts = useMemo(
    () => shifts.filter((s) => s.active),
    [shifts]
  );
  const shiftById = useMemo(
    () => new Map(shifts.map((s) => [s.id, s])),
    [shifts]
  );
  const doctorById = useMemo(
    () => new Map(doctors.map((d) => [d.id, d])),
    [doctors]
  );
  const holidaySet = useMemo(
    () => new Set(holidays.map((h) => h.date)),
    [holidays]
  );
  const requestsByDoctor = useMemo(
    () => groupRequestsByDoctor(parseRequests(requests)),
    [requests]
  );
  const groups = useMemo(
    () =>
      Array.from(
        new Set(
          activeShifts.filter((s) => s.kind === "duty").map((s) => s.group_name)
        )
      ),
    [activeShifts]
  );

  const cellMap = useMemo(() => {
    const map = new Map<string, EditorAssignment[]>();
    for (const a of assignments) {
      const key = cellKey(a.date, a.shift_id);
      const list = map.get(key);
      if (list) list.push(a);
      else map.set(key, [a]);
    }
    return map;
  }, [assignments]);

  const issues = useMemo(
    () =>
      validateSchedule({
        days,
        shifts: activeShifts,
        doctors,
        assignments,
        contextAssignments,
        requestsByDoctor,
      }),
    [
      days,
      activeShifts,
      doctors,
      assignments,
      contextAssignments,
      requestsByDoctor,
    ]
  );

  const issuesByCell = useMemo(() => {
    const map = new Map<string, Issue[]>();
    for (const issue of issues) {
      if (!issue.shiftId) continue;
      const key = cellKey(issue.date, issue.shiftId);
      const list = map.get(key);
      if (list) list.push(issue);
      else map.set(key, [issue]);
    }
    return map;
  }, [issues]);

  const stats = useMemo(
    () =>
      buildStats({
        days,
        shifts: activeShifts,
        doctors,
        assignments,
        contextAssignments,
        holidays: holidaySet,
      }),
    [days, activeShifts, doctors, assignments, contextAssignments, holidaySet]
  );

  const errorCount = issues.filter((i) => i.level === "error").length;
  const emptyCount = issues.filter((i) => i.type === "empty").length;

  /* ---------------- util penyimpanan ---------------- */

  /* ---------------- riwayat & undo ---------------- */

  // cermin dari state terkini, supaya pushHistory tidak perlu bergantung padanya
  const assignmentsRef = useRef(assignments);
  useEffect(() => {
    assignmentsRef.current = assignments;
  }, [assignments]);

  const pushHistory = useCallback(() => {
    setHistory((prev) => [...prev, assignmentsRef.current].slice(-HISTORY_LIMIT));
  }, []);

  const persist = useCallback(
    (action: () => Promise<unknown>) => {
      startSaving(async () => {
        try {
          await action();
          setSavedAt(
            new Date().toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
        } catch (error) {
          // penyimpanan gagal → state di layar tidak lagi sama dengan database.
          // `router.refresh()` saja tidak cukup karena tidak menyetel ulang
          // state lokal editor, jadi halaman dimuat ulang sungguhan. Perubahan
          // yang sudah tersimpan tetap aman; hanya yang gagal yang hilang.
          console.error(error);
          toast.error("Gagal menyimpan — halaman dimuat ulang");
          setTimeout(() => window.location.reload(), 1800);
        }
      });
    },
    []
  );

  const warnIfBlocked = useCallback(
    (doctorId: string, date: string, shiftId: string) => {
      const shift = shiftById.get(shiftId);
      if (!shift) return;
      const hits = checkAssignment({
        requests: requestsByDoctor.get(doctorId) ?? [],
        iso: date,
        shift,
      });
      const hard = hits.find((h) => h.severity === "hard");
      if (hard) {
        toast(
          `${doctorById.get(doctorId)?.short_name ?? "Dokter"} punya permintaan: ${hard.message}`,
          { icon: "⚠️" }
        );
      }
    },
    [shiftById, requestsByDoctor, doctorById]
  );

  /* ---------------- aksi ---------------- */

  const undo = useCallback(() => {
    if (history.length === 0) return;
    const snapshot = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setAssignments(snapshot);
    persist(async () => {
      const res = expectResult(
        await replaceAssignments(schedule.id, snapshot),
        "pembatalan perubahan"
      );
      // pakai id final dari database supaya state tidak menyimpan id sementara
      setAssignments(res.assignments);
    });
    toast.success("Perubahan terakhir dibatalkan");
  }, [history, persist, schedule.id]);

  // Ctrl+Z / Cmd+Z, kecuali saat sedang mengetik di kolom isian
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "z") return;
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey)
        return;
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable)
      )
        return;
      event.preventDefault();
      undo();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo]);

  const handleAdd = useCallback(
    (doctorId: string, date: string, shiftId: string) => {
      const key = cellKey(date, shiftId);
      const existing = cellMap.get(key) ?? [];
      if (existing.some((a) => a.doctor_id === doctorId)) {
        toast("Dokter sudah ada pada sel tersebut", { icon: "ℹ️" });
        return;
      }

      pushHistory();
      const tempId = `tmp_${Math.random().toString(36).slice(2, 10)}`;
      const optimistic: EditorAssignment = {
        id: tempId,
        date,
        shift_id: shiftId,
        doctor_id: doctorId,
        note: null,
        color: null,
      };
      setAssignments((prev) => [...prev, optimistic]);
      warnIfBlocked(doctorId, date, shiftId);

      persist(async () => {
        const res = expectResult(
          await addAssignment({
            scheduleId: schedule.id,
            date,
            shiftId,
            doctorId,
          }),
          "penambahan jadwal"
        );
        const finalId = res.id;
        setAssignments((prev) =>
          prev.map((a) => (a.id === tempId ? { ...a, id: finalId } : a))
        );
      });
    },
    [cellMap, persist, pushHistory, schedule.id, warnIfBlocked]
  );

  const handleMove = useCallback(
    (assignmentId: string, date: string, shiftId: string) => {
      const current = assignments.find((a) => a.id === assignmentId);
      if (!current) return;
      if (current.date === date && current.shift_id === shiftId) return;

      pushHistory();
      const target = cellMap.get(cellKey(date, shiftId)) ?? [];
      if (target.some((a) => a.doctor_id === current.doctor_id)) {
        // sudah ada di tujuan → cukup hapus yang lama
        setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
        persist(() => removeAssignment(schedule.id, assignmentId));
        return;
      }

      setAssignments((prev) =>
        prev.map((a) =>
          a.id === assignmentId ? { ...a, date, shift_id: shiftId } : a
        )
      );
      warnIfBlocked(current.doctor_id, date, shiftId);

      persist(() =>
        moveAssignment({
          scheduleId: schedule.id,
          assignmentId,
          date,
          shiftId,
        })
      );
    },
    [assignments, cellMap, persist, pushHistory, schedule.id, warnIfBlocked]
  );

  const handleRemove = useCallback(
    (assignmentId: string) => {
      pushHistory();
      setAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
      persist(() => removeAssignment(schedule.id, assignmentId));
    },
    [persist, pushHistory, schedule.id]
  );

  /** Tukar posisi dua penugasan (chip dijatuhkan tepat di atas chip lain) */
  const handleSwap = useCallback(
    (aId: string, bId: string) => {
      if (aId === bId) return;
      const a = assignments.find((x) => x.id === aId);
      const b = assignments.find((x) => x.id === bId);
      if (!a || !b) return;
      if (a.date === b.date && a.shift_id === b.shift_id) return;
      if (a.doctor_id === b.doctor_id) return;

      // pada sesi berkapasitas >1, tukar bisa membuat dokter ganda di satu sel
      const cellHas = (date: string, shiftId: string, doctorId: string) =>
        (cellMap.get(cellKey(date, shiftId)) ?? []).some(
          (x) => x.doctor_id === doctorId && x.id !== aId && x.id !== bId
        );
      if (
        cellHas(b.date, b.shift_id, a.doctor_id) ||
        cellHas(a.date, a.shift_id, b.doctor_id)
      ) {
        toast("Dokter sudah ada pada sel tujuan", { icon: "ℹ️" });
        return;
      }

      pushHistory();
      setAssignments((prev) =>
        prev.map((x) => {
          if (x.id === aId) return { ...x, date: b.date, shift_id: b.shift_id };
          if (x.id === bId) return { ...x, date: a.date, shift_id: a.shift_id };
          return x;
        })
      );
      warnIfBlocked(a.doctor_id, b.date, b.shift_id);
      warnIfBlocked(b.doctor_id, a.date, a.shift_id);

      persist(async () => {
        const res = expectResult(
          await swapAssignments({ scheduleId: schedule.id, aId, bId }),
          "penukaran jadwal"
        );
        if (!res.ok) throw new Error(res.error);
      });
    },
    [assignments, cellMap, persist, pushHistory, schedule.id, warnIfBlocked]
  );

  /* ---------------- drag & drop ---------------- */

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    })
  );

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current as
      | { type: string; doctorId: string }
      | undefined;
    if (!data) return;
    setDragging({
      doctorId: data.doctorId,
      label: doctorDisplay(doctorById.get(data.doctorId)),
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragging(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as
      | {
          type: "pool" | "chip";
          doctorId: string;
          assignmentId?: string;
        }
      | undefined;
    if (!activeData) return;

    const overData = over.data.current as
      | {
          type: "cell" | "chip";
          date: string;
          shiftId: string;
          assignmentId?: string;
        }
      | undefined;
    if (!overData) return;

    // dijatuhkan tepat di atas chip lain → tukar posisi keduanya
    if (
      overData.type === "chip" &&
      overData.assignmentId &&
      activeData.type === "chip" &&
      activeData.assignmentId
    ) {
      handleSwap(activeData.assignmentId, overData.assignmentId);
      return;
    }

    if (activeData.type === "pool") {
      handleAdd(activeData.doctorId, overData.date, overData.shiftId);
    } else if (activeData.assignmentId) {
      handleMove(activeData.assignmentId, overData.date, overData.shiftId);
    }
  }

  /**
   * Chip diprioritaskan di atas sel yang menaunginya, supaya menjatuhkan tepat
   * di atas seorang dokter selalu berarti "tukar", bukan "pindah ke sel ini".
   */
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const hits = pointerWithin(args);
    const chipHit = hits.find((hit) => String(hit.id).startsWith("chipdrop:"));
    return chipHit ? [chipHit] : hits;
  }, []);

  /* ---------------- fitur toolbar ---------------- */

  function runAutoFill() {
    const result = autoFill({
      days,
      shifts: activeShifts,
      doctors,
      assignments,
      contextAssignments,
      requestsByDoctor,
      options: autoOptions,
    });

    pushHistory();
    setAssignments(result.assignments);
    setAutoOpen(false);
    persist(async () => {
      const res = expectResult(
        await replaceAssignments(schedule.id, result.assignments),
        "penyusunan otomatis"
      );
      setAssignments(res.assignments);
    });

    if (result.unfilled.length > 0) {
      toast(
        `${result.added} shift terisi. ${result.unfilled.length} slot tidak bisa diisi karena tidak ada dokter yang memenuhi syarat.`,
        { icon: "⚠️", duration: 6000 }
      );
    } else {
      toast.success(`${result.added} shift berhasil disusun otomatis`);
    }
  }

  function syncLeaveColumn() {
    const leaveShift = activeShifts.find((s) => s.kind === "leave");
    if (!leaveShift) {
      toast.error("Belum ada kolom bertipe cuti. Tambahkan di menu Sesi Jaga.");
      return;
    }

    const derived = deriveLeaveAssignments({
      days,
      leaveShiftId: leaveShift.id,
      doctors,
      requestsByDoctor,
      existing: assignments,
    });

    if (derived.length === 0) {
      toast("Kolom cuti sudah sesuai permintaan", { icon: "✅" });
      return;
    }

    pushHistory();
    setAssignments((prev) => [...prev, ...derived]);
    persist(async () => {
      const res = expectResult(
        await addAssignmentsBulk(
          schedule.id,
          derived.map(({ date, shift_id, doctor_id, note, color }) => ({
            date,
            shift_id,
            doctor_id,
            note,
            color,
          }))
        ),
        "sinkronisasi cuti"
      );
      // tukar baris sementara dengan baris hasil simpan (id final)
      const tempIds = new Set(derived.map((a) => a.id));
      setAssignments((prev) => [
        ...prev.filter((a) => !tempIds.has(a.id)),
        ...res.assignments,
      ]);
    });
    toast.success(`${derived.length} keterangan cuti ditambahkan`);
  }

  function clearDuty() {
    pushHistory();
    const leaveIds = new Set(
      shifts.filter((s) => s.kind === "leave").map((s) => s.id)
    );
    setAssignments((prev) => prev.filter((a) => leaveIds.has(a.shift_id)));
    persist(() => clearAssignments(schedule.id, "duty"));
    toast.success("Seluruh sesi jaga dikosongkan");
  }

  function exportSchedule() {
    const csv = buildScheduleCsv({
      days,
      shifts: activeShifts,
      doctors,
      assignments,
      holidays: holidaySet,
    });
    downloadCsv(
      scheduleFileName(schedule.year, schedule.month, "jadwal"),
      csv
    );
  }

  function exportStats() {
    const csv = buildStatsCsv({ stats, doctors, groups });
    downloadCsv(scheduleFileName(schedule.year, schedule.month, "rekap"), csv);
  }

  function exportDoctorIcs(doctor: Doctor) {
    const ics = buildDoctorIcs({
      doctor,
      shifts: activeShifts,
      assignments,
      year: schedule.year,
      month: schedule.month,
    });
    const name = safeFileName(doctor.short_name || doctor.name);
    downloadIcs(
      `jaga-${name}-${schedule.year}-${String(schedule.month).padStart(2, "0")}.ics`,
      ics
    );
  }

  function focusIssue(issue: Issue) {
    if (!issue.shiftId) {
      if (issue.doctorId) setHighlight(issue.doctorId);
      return;
    }
    const key = cellKey(issue.date, issue.shiftId);
    const node = document.querySelector(`[data-cell="${key}"]`);
    node?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFocusKey(key);
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => setFocusKey(null), 1600);
  }

  /* ---------------- kandidat untuk quick add ---------------- */

  const quickAddCandidates = useMemo(() => {
    if (!quickAdd) return [];
    const shift = shiftById.get(quickAdd.shiftId);
    if (!shift) return [];

    const takenToday = new Set(
      assignments
        .filter(
          (a) =>
            a.date === quickAdd.date &&
            shiftById.get(a.shift_id)?.kind === "duty"
        )
        .map((a) => a.doctor_id)
    );
    const inCell = new Set(
      (cellMap.get(cellKey(quickAdd.date, quickAdd.shiftId)) ?? []).map(
        (a) => a.doctor_id
      )
    );

    return doctors
      .filter((d) => d.active && !inCell.has(d.id))
      .map((doctor) => {
        const hits = checkAssignment({
          requests: requestsByDoctor.get(doctor.id) ?? [],
          iso: quickAdd.date,
          shift,
        });
        const stat = stats.find((s) => s.doctorId === doctor.id);
        return {
          doctor,
          total: stat?.total ?? 0,
          blocked: hits.some((h) => h.severity === "hard"),
          busy: takenToday.has(doctor.id),
          reasons: hits.map((h) => h.message),
        };
      })
      .sort((a, b) => {
        const score = (x: (typeof a)) =>
          (x.blocked ? 100 : 0) + (x.busy ? 50 : 0) + x.total;
        return score(a) - score(b);
      });
  }, [
    quickAdd,
    shiftById,
    assignments,
    cellMap,
    doctors,
    requestsByDoctor,
    stats,
  ]);

  /* ---------------- render ---------------- */

  return (
    <DndContext
      // id tetap supaya id aksesibilitas dnd-kit sama antara server & klien
      id="jadwal-jaga-dnd"
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragging(null)}
    >
      {/* toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-gray-0 p-3">
        <div className="me-auto flex items-center gap-2">
          <Badge
            variant="flat"
            color={schedule.status === "published" ? "success" : "warning"}
          >
            {schedule.status === "published" ? "Terbit" : "Draft"}
          </Badge>
          <Badge variant="flat" color={errorCount > 0 ? "danger" : "success"}>
            {errorCount} konflik
          </Badge>
          <Badge variant="flat">{emptyCount} slot kosong</Badge>
          <span className="flex items-center gap-1 text-xs text-gray-500">
            {saving ? (
              <>
                <PiFloppyDiskBold className="h-3.5 w-3.5 animate-pulse" />
                menyimpan…
              </>
            ) : savedAt ? (
              <>
                <PiCheckCircleBold className="h-3.5 w-3.5 text-green" />
                tersimpan {savedAt}
              </>
            ) : (
              "tersimpan otomatis"
            )}
          </span>
        </div>

        <Tooltip
          content={
            history.length > 0
              ? `Batalkan perubahan terakhir (Ctrl+Z) — ${history.length} langkah tersimpan`
              : "Belum ada perubahan yang bisa dibatalkan"
          }
          placement="bottom"
        >
          <span>
            <Button
              size="sm"
              variant="outline"
              disabled={history.length === 0}
              onClick={undo}
            >
              <PiArrowUUpLeftBold className="me-1.5 h-4 w-4" /> Undo
            </Button>
          </span>
        </Tooltip>

        <Button size="sm" onClick={() => setAutoOpen(true)}>
          <PiMagicWandBold className="me-1.5 h-4 w-4" /> Susun Otomatis
        </Button>

        <Tooltip
          content="Isi kolom cuti dari data permintaan dokter"
          placement="bottom"
        >
          <Button size="sm" variant="outline" onClick={syncLeaveColumn}>
            <PiUmbrellaBold className="me-1.5 h-4 w-4" /> Sinkron Cuti
          </Button>
        </Tooltip>

        <ConfirmButton
          title="Kosongkan semua sesi jaga?"
          description="Kolom cuti tetap dipertahankan. Tindakan ini tidak dapat dibatalkan."
          confirmLabel="Ya, kosongkan"
          onConfirm={clearDuty}
          trigger={(open) => (
            <Button size="sm" variant="outline" onClick={open}>
              <PiBroomBold className="me-1.5 h-4 w-4" /> Bersihkan
            </Button>
          )}
        />

        <Button size="sm" variant="outline" onClick={exportSchedule}>
          <PiDownloadSimpleBold className="me-1.5 h-4 w-4" /> Export
        </Button>

        <Tooltip
          content="Unduh jadwal seorang dokter sebagai berkas kalender"
          placement="bottom"
        >
          <Button size="sm" variant="outline" onClick={() => setIcsOpen(true)}>
            <PiCalendarPlusBold className="me-1.5 h-4 w-4" /> Kalender
          </Button>
        </Tooltip>

        <Link href={routes.schedulePrint(schedule.id)} target="_blank">
          <Button size="sm" variant="outline">
            <PiPrinterBold className="me-1.5 h-4 w-4" /> Cetak
          </Button>
        </Link>

        <Button
          size="sm"
          variant={schedule.status === "published" ? "outline" : "solid"}
          isLoading={saving}
          onClick={() =>
            persist(async () => {
              await setScheduleStatus(
                schedule.id,
                schedule.status === "published" ? "draft" : "published"
              );
              router.refresh();
            })
          }
        >
          {schedule.status === "published" ? "Jadikan Draft" : "Terbitkan"}
        </Button>
      </div>

      {/* konten */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[210px_minmax(0,1fr)_300px]">
        <div className="order-2 xl:order-1">
          <DoctorPool
            doctors={doctors}
            stats={stats}
            highlightDoctorId={highlightDoctorId}
            onHighlight={setHighlight}
          />
        </div>

        <div className="order-1 min-w-0 xl:order-2">
          <ScheduleGrid
            days={days}
            shifts={activeShifts}
            doctorById={doctorById}
            cellMap={cellMap}
            issuesByCell={issuesByCell}
            holidays={holidaySet}
            highlightDoctorId={highlightDoctorId}
            focusKey={focusKey}
            onOpenAssignment={(assignment) => {
              setDetail(assignment);
              setDetailDraft({
                note: assignment.note ?? "",
                color: assignment.color ?? "",
              });
            }}
            onRemoveAssignment={handleRemove}
            onQuickAdd={(date, shiftId) => setQuickAdd({ date, shiftId })}
            onEditShiftColor={(shift) => {
              setColorShift(shift);
              setColorDraft({ bg: shift.bg_color, fg: shift.text_color });
            }}
          />
        </div>

        <div className="order-3 h-[560px] xl:h-[calc(100vh-260px)]">
          <SidePanel
            issues={issues}
            stats={stats}
            doctors={doctors}
            groups={groups}
            highlightDoctorId={highlightDoctorId}
            onHighlight={setHighlight}
            onFocusIssue={focusIssue}
            onExportStats={exportStats}
          />
        </div>
      </div>

      {/* overlay saat drag */}
      <DragOverlay dropAnimation={null}>
        {dragging && (
          <div className="flex items-center gap-1.5 rounded bg-gray-900 px-2 py-1 text-[11px] font-medium text-white shadow-lg">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  doctorById.get(dragging.doctorId)?.color ?? "#fff",
              }}
            />
            {dragging.label}
          </div>
        )}
      </DragOverlay>

      {/* ---------- detail penugasan ---------- */}
      <Modal isOpen={detail !== null} onClose={() => setDetail(null)} size="sm">
        {detail && (
          <div className="p-6">
            <Title as="h5" className="mb-1">
              {doctorById.get(detail.doctor_id)?.name}
            </Title>
            <Text className="mb-5 text-sm text-gray-500">
              {shiftById.get(detail.shift_id)?.name} ·{" "}
              {formatDateLabel(detail.date)}
            </Text>

            <Textarea
              label="Keterangan"
              placeholder="mis. tukar dengan dr. Ana, masuk siang, on-call"
              value={detailDraft.note}
              onChange={(e) =>
                setDetailDraft({ ...detailDraft, note: e.target.value })
              }
            />

            <div className="mt-4">
              <ColorPickerField
                label="Warna latar khusus"
                value={
                  detailDraft.color ||
                  shiftById.get(detail.shift_id)?.bg_color ||
                  "#FFFFFF"
                }
                onChange={(color) => setDetailDraft({ ...detailDraft, color })}
                presets={COLOR_PRESETS}
              />
              {detailDraft.color && (
                <button
                  type="button"
                  onClick={() => setDetailDraft({ ...detailDraft, color: "" })}
                  className="mt-1.5 text-xs text-primary hover:underline"
                >
                  ikuti warna kolom
                </button>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between gap-2.5">
              <Button
                variant="text"
                color="danger"
                onClick={() => {
                  handleRemove(detail.id);
                  setDetail(null);
                }}
              >
                Hapus dari jadwal
              </Button>

              <div className="flex gap-2.5">
                <Button variant="outline" onClick={() => setDetail(null)}>
                  Batal
                </Button>
                <Button
                  onClick={() => {
                    const note = detailDraft.note.trim() || null;
                    const color = detailDraft.color || null;
                    pushHistory();
                    setAssignments((prev) =>
                      prev.map((a) =>
                        a.id === detail.id ? { ...a, note, color } : a
                      )
                    );
                    persist(() =>
                      updateAssignmentDetail({
                        scheduleId: schedule.id,
                        id: detail.id,
                        note,
                        color,
                      })
                    );
                    setDetail(null);
                  }}
                >
                  Simpan
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- tambah cepat ---------- */}
      <Modal isOpen={quickAdd !== null} onClose={() => setQuickAdd(null)} size="md">
        {quickAdd && (
          <div className="p-6">
            <Title as="h5" className="mb-1">
              {shiftById.get(quickAdd.shiftId)?.name}
            </Title>
            <Text className="mb-4 text-sm text-gray-500">
              {formatDateLabel(quickAdd.date)} — pilih dokter, diurutkan dari
              beban paling ringan.
            </Text>

            <div className="jadwal-scroll max-h-[380px] space-y-1.5 overflow-y-auto pe-1">
              {quickAddCandidates.map(
                ({ doctor, total, blocked, busy, reasons }) => (
                  <button
                    key={doctor.id}
                    type="button"
                    onClick={() => {
                      handleAdd(doctor.id, quickAdd.date, quickAdd.shiftId);
                      setQuickAdd(null);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-md border p-2.5 text-start transition hover:border-gray-500",
                      blocked
                        ? "border-red-lighter bg-red-lighter/25"
                        : busy
                          ? "border-orange-lighter bg-orange-lighter/25"
                          : "border-gray-200"
                    )}
                  >
                    <span
                      className="h-6 w-6 shrink-0 rounded-full border border-black/10"
                      style={{ backgroundColor: doctor.color }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-900">
                        {doctor.name}
                      </span>
                      <span className="block text-xs text-gray-500">
                        {blocked
                          ? reasons.join(" · ")
                          : busy
                            ? "Sudah ada shift lain di hari ini"
                            : `${total} shift bulan ini`}
                      </span>
                    </span>
                    {blocked && (
                      <Badge size="sm" color="danger" variant="flat">
                        terhalang
                      </Badge>
                    )}
                    {!blocked && busy && (
                      <Badge size="sm" color="warning" variant="flat">
                        dobel
                      </Badge>
                    )}
                  </button>
                )
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <Button variant="outline" onClick={() => setQuickAdd(null)}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- warna kolom ---------- */}
      <Modal
        isOpen={colorShift !== null}
        onClose={() => setColorShift(null)}
        size="sm"
      >
        {colorShift && (
          <div className="p-6">
            <Title as="h5" className="mb-5">
              Warna kolom {colorShift.name}
            </Title>

            <div className="space-y-4">
              <ColorPickerField
                label="Warna latar"
                value={colorDraft.bg}
                onChange={(bg) =>
                  setColorDraft({ bg, fg: readableTextColor(bg) })
                }
              />
              <ColorPickerField
                label="Warna teks"
                value={colorDraft.fg}
                onChange={(fg) => setColorDraft({ ...colorDraft, fg })}
              />

              <div
                className="rounded-md border border-black/10 px-3 py-2 text-center text-sm font-semibold"
                style={{
                  backgroundColor: colorDraft.bg,
                  color: colorDraft.fg,
                }}
              >
                {colorShift.name}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setColorShift(null)}>
                Batal
              </Button>
              <Button
                onClick={() =>
                  persist(async () => {
                    await updateShiftColor(
                      colorShift.id,
                      colorDraft.bg,
                      colorDraft.fg
                    );
                    setColorShift(null);
                    router.refresh();
                  })
                }
              >
                Simpan warna
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------- opsi susun otomatis ---------- */}
      <Modal isOpen={autoOpen} onClose={() => setAutoOpen(false)} size="md">
        <div className="p-6">
          <Title as="h4" className="mb-1">
            Susun Jadwal Otomatis
          </Title>
          <Text className="mb-5 text-sm text-gray-500">
            {formatMonthLabel(schedule.year, schedule.month)} — pembagian shift
            diratakan berdasarkan beban tiap dokter, dengan mematuhi permintaan
            yang sudah dicatat.
          </Text>

          <div className="space-y-3.5">
            <Switch
              checked={autoOptions.keepExisting}
              onChange={(e) =>
                setAutoOptions({
                  ...autoOptions,
                  keepExisting: e.target.checked,
                })
              }
              label="Pertahankan jadwal yang sudah terisi"
              helperText="Matikan untuk menyusun ulang dari nol."
            />
            <Switch
              checked={autoOptions.avoidNightToMorning}
              onChange={(e) =>
                setAutoOptions({
                  ...autoOptions,
                  avoidNightToMorning: e.target.checked,
                })
              }
              label="Hindari jaga malam lalu besok jaga non-malam"
            />
            <Switch
              checked={autoOptions.avoidBackToBack}
              onChange={(e) =>
                setAutoOptions({
                  ...autoOptions,
                  avoidBackToBack: e.target.checked,
                })
              }
              label="Hindari jaga dua hari berturut-turut"
              helperText="Bisa menyebabkan slot kosong bila jumlah dokter terbatas."
            />
            <Switch
              checked={autoOptions.respectSoftRequests}
              onChange={(e) =>
                setAutoOptions({
                  ...autoOptions,
                  respectSoftRequests: e.target.checked,
                })
              }
              label="Patuhi juga permintaan yang bersifat opsional"
            />
          </div>

          <div className="mt-6 flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setAutoOpen(false)}>
              Batal
            </Button>
            <Button onClick={runAutoFill}>
              <PiMagicWandBold className="me-1.5 h-4 w-4" /> Susun Sekarang
            </Button>
          </div>
        </div>
      </Modal>
      {/* ---------- unduh kalender per dokter ---------- */}
      <Modal isOpen={icsOpen} onClose={() => setIcsOpen(false)} size="md">
        <div className="p-6">
          <Title as="h4" className="mb-1">
            Kalender per Dokter
          </Title>
          <Text className="mb-5 text-sm text-gray-500">
            Unduh jadwal {formatMonthLabel(schedule.year, schedule.month)} untuk
            seorang dokter sebagai berkas <code>.ics</code>. Berkasnya bisa
            langsung dibuka di Google Calendar atau Kalender iPhone — sesi malam
            yang melewati tengah malam otomatis berakhir di hari berikutnya.
          </Text>

          <div className="jadwal-scroll max-h-[320px] space-y-1.5 overflow-y-auto">
            {doctors
              .filter((d) => d.active)
              .map((doctor) => {
                const count = assignments.filter(
                  (a) => a.doctor_id === doctor.id
                ).length;
                return (
                  <button
                    key={doctor.id}
                    type="button"
                    disabled={count === 0}
                    onClick={() => exportDoctorIcs(doctor)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md border p-2 text-start transition",
                      count === 0
                        ? "cursor-not-allowed border-gray-200 opacity-50"
                        : "border-gray-200 hover:border-primary hover:bg-primary-lighter/30"
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: doctor.color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-gray-900">
                      {doctor.short_name || doctor.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      {count > 0 ? `${count} sesi` : "belum ada jadwal"}
                    </span>
                    <PiDownloadSimpleBold className="h-4 w-4 shrink-0 text-gray-500" />
                  </button>
                );
              })}
          </div>

          <div className="mt-6 flex justify-end">
            <Button variant="outline" onClick={() => setIcsOpen(false)}>
              Tutup
            </Button>
          </div>
        </div>
      </Modal>
    </DndContext>
  );
}
