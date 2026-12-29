"use client";

import { Select } from "rizzui";

export type SelectFieldOption<T extends string = string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

/**
 * Pembungkus Select RizzUI.
 *
 * Secara bawaan `getOptionValue` RizzUI adalah fungsi identitas, sehingga
 * `value` harus berupa objek option dan `onChange` mengembalikan objek option
 * pula. Wrapper ini menyederhanakannya: `value` dan `onChange` selalu bekerja
 * dengan nilai string, dan label pada kotak select dicari otomatis dari
 * `options`.
 */
export default function SelectField<T extends string = string>({
  options,
  value,
  onChange,
  label,
  placeholder,
  helperText,
  className,
  labelClassName,
  searchable,
  disabled,
  error,
  size,
}: {
  options: ReadonlyArray<SelectFieldOption<T>>;
  value: T;
  onChange: (value: T) => void;
  label?: React.ReactNode;
  placeholder?: string;
  helperText?: React.ReactNode;
  className?: string;
  labelClassName?: string;
  searchable?: boolean;
  disabled?: boolean;
  error?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  return (
    <Select<SelectFieldOption<T>>
      options={options as SelectFieldOption<T>[]}
      value={value}
      onChange={(next: T) => onChange(next)}
      getOptionValue={(option) => option.value}
      displayValue={(current) =>
        options.find((option) => option.value === String(current))?.label ?? ""
      }
      label={label}
      placeholder={placeholder}
      helperText={helperText}
      className={className}
      labelClassName={labelClassName}
      searchable={searchable}
      disabled={disabled}
      error={error}
      size={size}
    />
  );
}
