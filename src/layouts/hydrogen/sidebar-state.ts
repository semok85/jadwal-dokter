"use client";

import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";

/**
 * Status ciut/lebar sidebar, diingat di localStorage.
 *
 * Nilai awal tetap `false` pada render pertama (server maupun klien) sehingga
 * tidak menimbulkan hydration mismatch; nilai dari localStorage diterapkan
 * setelah komponen ter-mount.
 */
export const sidebarCollapsedAtom = atomWithStorage(
  "jadwal-jaga:sidebar-collapsed",
  false
);

export function useSidebarCollapsed() {
  return useAtom(sidebarCollapsedAtom);
}

/** lebar sidebar saat diciutkan (px) */
export const COLLAPSED_WIDTH = 76;
