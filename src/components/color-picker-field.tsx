"use client";

import { useState } from "react";
import { HexColorPicker } from "react-colorful";
import { Popover, Text } from "rizzui";
import cn from "@/utils/class-names";
import { COLOR_PRESETS, isValidHex } from "@/lib/colors";

export default function ColorPickerField({
  label,
  value,
  onChange,
  presets = COLOR_PRESETS,
  className,
  disabled,
}: {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
  presets?: string[];
  className?: string;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(value);

  function commit(hex: string) {
    setDraft(hex);
    if (isValidHex(hex)) onChange(hex.toUpperCase());
  }

  return (
    <div className={cn("w-full", className)}>
      {label && (
        <Text className="mb-1.5 block text-sm font-medium text-gray-900">
          {label}
        </Text>
      )}

      <Popover placement="bottom-start" enableOverlay={false}>
        <Popover.Trigger>
          <button
            type="button"
            disabled={disabled}
            className={cn(
              "flex h-10 w-full items-center gap-2.5 rounded-md border border-gray-300 bg-gray-0 px-3 text-sm text-gray-700 transition",
              "hover:border-gray-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
              disabled && "cursor-not-allowed opacity-60"
            )}
          >
            <span
              className="h-5 w-5 shrink-0 rounded border border-black/10"
              style={{ backgroundColor: value }}
            />
            <span className="font-mono uppercase">{value}</span>
          </button>
        </Popover.Trigger>

        <Popover.Content className="z-[9999] w-[236px] p-3">
          <HexColorPicker
            color={value}
            onChange={commit}
            style={{ width: "100%" }}
          />

          <input
            value={draft}
            onChange={(e) => commit(e.target.value)}
            onBlur={() => setDraft(value)}
            className="mt-3 h-9 w-full rounded-md border border-gray-300 bg-gray-0 px-2.5 font-mono text-sm uppercase text-gray-700 focus:border-primary focus:outline-none focus:ring-0"
            placeholder="#FFFFFF"
          />

          <div className="mt-3 grid grid-cols-10 gap-1">
            {presets.map((hex) => (
              <button
                key={hex}
                type="button"
                title={hex}
                onClick={() => commit(hex)}
                className={cn(
                  "h-5 w-full rounded border transition",
                  value.toUpperCase() === hex.toUpperCase()
                    ? "border-gray-900 ring-1 ring-gray-900"
                    : "border-black/10 hover:scale-110"
                )}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </Popover.Content>
      </Popover>
    </div>
  );
}
