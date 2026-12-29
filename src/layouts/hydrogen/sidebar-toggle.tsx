"use client";

import { ActionIcon, Tooltip } from "rizzui";
import { PiSidebarSimpleBold } from "react-icons/pi";
import cn from "@/utils/class-names";
import { useSidebarCollapsed } from "@/layouts/hydrogen/sidebar-state";

export default function SidebarToggle({ className }: { className?: string }) {
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  return (
    <Tooltip
      content={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
      placement="bottom"
    >
      <ActionIcon
        aria-label={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
        variant="text"
        onClick={() => setCollapsed(!collapsed)}
        className={cn(
          "me-3 hidden h-[34px] w-[34px] shadow backdrop-blur-md xl:inline-flex dark:bg-gray-100",
          className
        )}
      >
        <PiSidebarSimpleBold
          className={cn("h-[18px] w-auto transition", collapsed && "rotate-180")}
        />
      </ActionIcon>
    </Tooltip>
  );
}
