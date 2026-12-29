"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { ActionIcon, Tooltip } from "rizzui";
import { PiGearBold, PiMoonBold, PiSunBold } from "react-icons/pi";
import { routes } from "@/config/routes";
import { useIsMounted } from "@/hooks/use-is-mounted";

export default function HeaderMenuRight() {
  const { theme, setTheme } = useTheme();
  const isMounted = useIsMounted();

  return (
    <div className="ms-auto flex shrink-0 items-center gap-2 text-gray-700 xs:gap-3">
      <Tooltip content="Ganti tema" placement="bottom">
        <ActionIcon
          aria-label="Ganti tema"
          variant="text"
          className="relative h-[34px] w-[34px] shadow backdrop-blur-md md:h-9 md:w-9 dark:bg-gray-100"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {isMounted && theme === "dark" ? (
            <PiSunBold className="h-[18px] w-auto" />
          ) : (
            <PiMoonBold className="h-[18px] w-auto" />
          )}
        </ActionIcon>
      </Tooltip>

      <Tooltip content="Pengaturan sesi jaga" placement="bottom">
        <Link href={routes.shifts}>
          <ActionIcon
            aria-label="Pengaturan"
            variant="text"
            className="relative h-[34px] w-[34px] shadow backdrop-blur-md md:h-9 md:w-9 dark:bg-gray-100"
          >
            <PiGearBold className="h-[18px] w-auto" />
          </ActionIcon>
        </Link>
      </Tooltip>
    </div>
  );
}
