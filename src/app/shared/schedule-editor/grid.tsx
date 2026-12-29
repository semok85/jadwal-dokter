"use client";

import { memo, useCallback } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  PiNoteBold,
  PiPaletteBold,
  PiPlusBold,
  PiWarningBold,
  PiXBold,
} from "react-icons/pi";
import { Tooltip } from "rizzui";
import type { Doctor, ShiftType } from "@/db/types";
import type { EditorAssignment, Issue } from "@/lib/validate";
import type { MonthDay } from "@/lib/date";
import { readableTextColor } from "@/lib/colors";
import cn from "@/utils/class-names";

export const cellKey = (date: string, shiftId: string) => `${date}|${shiftId}`;

export function doctorDisplay(doctor: Doctor | undefined) {
  if (!doctor) return "—";
  const base = doctor.short_name?.trim() || doctor.name;
  return doctor.code ? `${base} · ${doctor.code}` : base;
}

/* ------------------------------------------------------------------ */
/* Chip dokter di dalam sel                                            */
/* ------------------------------------------------------------------ */

function AssignmentChip({
  assignment,
  doctor,
  shift,
  issues,
  dimmed,
  onOpen,
  onRemove,
}: {
  assignment: EditorAssignment;
  doctor: Doctor | undefined;
  shift: ShiftType;
  issues: Issue[];
  dimmed: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `chip:${assignment.id}`,
    data: {
      type: "chip",
      assignmentId: assignment.id,
      doctorId: assignment.doctor_id,
      date: assignment.date,
      shiftId: assignment.shift_id,
    },
  });

  // chip juga menjadi target jatuh: menjatuhkan chip lain di atasnya = menukar
  const { setNodeRef: setDropRef, isOver: isSwapTarget } = useDroppable({
    id: `chipdrop:${assignment.id}`,
    data: {
      type: "chip",
      assignmentId: assignment.id,
      doctorId: assignment.doctor_id,
      date: assignment.date,
      shiftId: assignment.shift_id,
    },
  });

  // identitas ref harus stabil, kalau tidak dnd-kit mendaftar ulang tiap render
  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      setNodeRef(node);
      setDropRef(node);
    },
    [setNodeRef, setDropRef]
  );

  const bg = assignment.color || shift.bg_color;
  const fg = assignment.color ? readableTextColor(bg) : shift.text_color;
  const hasError = issues.some((i) => i.level === "error");
  const hasWarning = issues.some((i) => i.level === "warning");

  const chip = (
    <div
      ref={setRefs}
      {...listeners}
      {...attributes}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "jadwal-chip group/chip relative flex w-full cursor-grab items-center gap-1 rounded px-1.5 py-1 text-left text-[11px] font-medium leading-tight transition active:cursor-grabbing",
        isDragging && "opacity-30",
        dimmed && "opacity-25",
        isSwapTarget && !isDragging && "ring-2 ring-primary",
        hasError && "ring-1 ring-red",
        !hasError && hasWarning && "ring-1 ring-orange"
      )}
      style={{ backgroundColor: bg, color: fg }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full border border-black/20"
        style={{ backgroundColor: doctor?.color ?? "#94A3B8" }}
      />
      <span className="min-w-0 flex-1 truncate">{doctorDisplay(doctor)}</span>
      {assignment.note && <PiNoteBold className="h-3 w-3 shrink-0 opacity-70" />}
      {(hasError || hasWarning) && (
        <PiWarningBold
          className={cn(
            "h-3 w-3 shrink-0",
            hasError ? "text-red-dark" : "text-orange-dark"
          )}
        />
      )}

      {/* tombol hapus: stopPropagation supaya tidak memicu drag/klik chip */}
      <button
        type="button"
        aria-label="Hapus dari jadwal"
        title="Hapus dari jadwal"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onRemove();
        }}
        className="absolute end-0.5 top-1/2 hidden -translate-y-1/2 rounded bg-black/10 p-[3px] text-current opacity-0 transition hover:bg-black/30 group-hover/chip:block group-hover/chip:opacity-100 group-focus-within/chip:block group-focus-within/chip:opacity-100"
      >
        <PiXBold className="h-2.5 w-2.5" />
      </button>
    </div>
  );

  if (issues.length === 0) return chip;

  return (
    <Tooltip
      placement="top"
      content={
        <div className="max-w-[260px] space-y-1 text-xs">
          {issues.map((issue) => (
            <div key={issue.key}>• {issue.message}</div>
          ))}
        </div>
      }
    >
      {chip}
    </Tooltip>
  );
}

/* ------------------------------------------------------------------ */
/* Sel jadwal (droppable)                                              */
/* ------------------------------------------------------------------ */

function ScheduleCell({
  day,
  shift,
  assignments,
  doctorById,
  issues,
  highlightDoctorId,
  focused,
  onOpenAssignment,
  onRemoveAssignment,
  onQuickAdd,
}: {
  day: MonthDay;
  shift: ShiftType;
  assignments: EditorAssignment[];
  doctorById: Map<string, Doctor>;
  issues: Issue[];
  highlightDoctorId: string | null;
  focused: boolean;
  onOpenAssignment: (assignment: EditorAssignment) => void;
  onRemoveAssignment: (assignmentId: string) => void;
  onQuickAdd: (date: string, shiftId: string) => void;
}) {
  const id = cellKey(day.date, shift.id);
  const { setNodeRef, isOver } = useDroppable({
    id: `cell:${id}`,
    data: { type: "cell", date: day.date, shiftId: shift.id },
  });

  const isUnderfilled =
    shift.kind === "duty" && assignments.length < shift.capacity;

  return (
    <td
      ref={setNodeRef}
      data-cell={id}
      className={cn(
        "jadwal-cell-drop border-b border-e border-gray-200 p-1 align-top",
        isOver && "bg-primary-lighter/60 shadow-[inset_0_0_0_2px] shadow-primary",
        focused && "jadwal-highlight"
      )}
    >
      <div className="flex min-h-[30px] flex-col gap-1">
        {assignments.map((assignment) => (
          <AssignmentChip
            key={assignment.id}
            assignment={assignment}
            doctor={doctorById.get(assignment.doctor_id)}
            shift={shift}
            issues={issues.filter((i) => i.doctorId === assignment.doctor_id)}
            dimmed={
              highlightDoctorId !== null &&
              highlightDoctorId !== assignment.doctor_id
            }
            onOpen={() => onOpenAssignment(assignment)}
            onRemove={() => onRemoveAssignment(assignment.id)}
          />
        ))}

        {isUnderfilled && (
          <button
            type="button"
            onClick={() => onQuickAdd(day.date, shift.id)}
            className="flex items-center justify-center gap-1 rounded border border-dashed border-gray-300 py-1 text-[10px] text-gray-400 transition hover:border-primary hover:text-primary"
          >
            <PiPlusBold className="h-2.5 w-2.5" /> kosong
          </button>
        )}

        {!isUnderfilled && shift.kind === "leave" && (
          <button
            type="button"
            onClick={() => onQuickAdd(day.date, shift.id)}
            className="h-3 rounded text-[10px] text-transparent transition hover:bg-gray-100 hover:text-gray-400"
          >
            +
          </button>
        )}
      </div>
    </td>
  );
}

/* ------------------------------------------------------------------ */
/* Grid utuh                                                           */
/* ------------------------------------------------------------------ */

function ScheduleGridBase({
  days,
  shifts,
  doctorById,
  cellMap,
  issuesByCell,
  holidays,
  highlightDoctorId,
  focusKey,
  onOpenAssignment,
  onRemoveAssignment,
  onQuickAdd,
  onEditShiftColor,
}: {
  days: MonthDay[];
  shifts: ShiftType[];
  doctorById: Map<string, Doctor>;
  cellMap: Map<string, EditorAssignment[]>;
  issuesByCell: Map<string, Issue[]>;
  holidays: Set<string>;
  highlightDoctorId: string | null;
  focusKey: string | null;
  onOpenAssignment: (assignment: EditorAssignment) => void;
  onRemoveAssignment: (assignmentId: string) => void;
  onQuickAdd: (date: string, shiftId: string) => void;
  onEditShiftColor: (shift: ShiftType) => void;
}) {
  return (
    <div className="jadwal-scroll max-h-[calc(100vh-260px)] overflow-auto rounded-lg border border-gray-200 bg-gray-0">
      <table className="w-full border-collapse text-xs">
        <thead className="sticky top-0 z-20">
          <tr>
            <th className="sticky start-0 z-30 w-12 border-b border-e border-gray-200 bg-gray-100 px-2 py-2 text-center font-semibold text-gray-700">
              Tgl
            </th>
            <th className="sticky start-12 z-30 w-20 border-b border-e border-gray-200 bg-gray-100 px-2 py-2 text-start font-semibold text-gray-700">
              Hari
            </th>
            {shifts.map((shift) => (
              <th
                key={shift.id}
                className="group/th min-w-[132px] border-b border-e border-gray-200 px-2 py-2 text-center font-semibold"
                style={{
                  backgroundColor: shift.bg_color,
                  color: shift.text_color,
                }}
              >
                <div className="flex items-center justify-center gap-1">
                  <span>{shift.name}</span>
                  <button
                    type="button"
                    onClick={() => onEditShiftColor(shift)}
                    title="Ubah warna kolom"
                    className="opacity-0 transition group-hover/th:opacity-70 hover:!opacity-100"
                  >
                    <PiPaletteBold className="h-3.5 w-3.5" />
                  </button>
                </div>
                {shift.start_time && shift.end_time && (
                  <div className="text-[10px] font-normal opacity-70">
                    {shift.start_time}–{shift.end_time}
                  </div>
                )}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {days.map((day) => {
            const isHoliday = holidays.has(day.date);
            const isSunday = day.weekday === 0;
            return (
              <tr key={day.date} className="even:bg-gray-50/40">
                <td
                  className={cn(
                    "sticky start-0 z-10 border-b border-e border-gray-200 px-2 py-1 text-center font-semibold",
                    isHoliday || isSunday
                      ? "bg-red text-white"
                      : "bg-gray-0 text-gray-700"
                  )}
                >
                  {day.day}
                </td>
                <td
                  className={cn(
                    "sticky start-12 z-10 border-b border-e border-gray-200 px-2 py-1",
                    day.isWeekend
                      ? "bg-gray-100 font-medium text-gray-800"
                      : "bg-gray-0 text-gray-600"
                  )}
                >
                  <div className="flex items-center gap-1">
                    <span>{day.dayName}</span>
                    {isHoliday && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-red"
                        title="Hari libur"
                      />
                    )}
                  </div>
                </td>

                {shifts.map((shift) => {
                  const key = cellKey(day.date, shift.id);
                  return (
                    <ScheduleCell
                      key={key}
                      day={day}
                      shift={shift}
                      assignments={cellMap.get(key) ?? []}
                      doctorById={doctorById}
                      issues={issuesByCell.get(key) ?? []}
                      highlightDoctorId={highlightDoctorId}
                      focused={focusKey === key}
                      onOpenAssignment={onOpenAssignment}
                      onRemoveAssignment={onRemoveAssignment}
                      onQuickAdd={onQuickAdd}
                    />
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export const ScheduleGrid = memo(ScheduleGridBase);
