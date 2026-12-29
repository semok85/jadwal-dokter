/** Palet warna siap pakai untuk sesi jaga & dokter */
export const COLOR_PRESETS = [
  "#FEF3C7",
  "#FDE68A",
  "#FED7AA",
  "#FECACA",
  "#FEE2E2",
  "#FBCFE8",
  "#E9D5FF",
  "#DDD6FE",
  "#C7D2FE",
  "#BFDBFE",
  "#DBEAFE",
  "#BAE6FD",
  "#A5F3FC",
  "#CCFBF1",
  "#D1FAE5",
  "#DCFCE7",
  "#ECFCCB",
  "#F1F5F9",
  "#E2E8F0",
  "#CBD5E1",
];

export const DOCTOR_COLOR_PRESETS = [
  "#EF4444",
  "#F97316",
  "#F59E0B",
  "#EAB308",
  "#84CC16",
  "#22C55E",
  "#10B981",
  "#14B8A6",
  "#06B6D4",
  "#0EA5E9",
  "#3B82F6",
  "#6366F1",
  "#8B5CF6",
  "#A855F7",
  "#D946EF",
  "#EC4899",
];

function normalizeHex(hex: string) {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  return h;
}

export function hexToRgb(hex: string) {
  const h = normalizeHex(hex);
  return {
    r: parseInt(h.slice(0, 2), 16) || 0,
    g: parseInt(h.slice(2, 4), 16) || 0,
    b: parseInt(h.slice(4, 6), 16) || 0,
  };
}

/** Luminansi relatif (WCAG) — dipakai memilih warna teks kontras */
export function luminance(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/** Mengembalikan warna teks (gelap/terang) yang kontras dengan latar */
export function readableTextColor(bg: string, dark = "#111827", light = "#FFFFFF") {
  return luminance(bg) > 0.45 ? dark : light;
}

export function withAlpha(hex: string, alpha: number) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isValidHex(value: string) {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}
