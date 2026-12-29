"use client";

import Link from "next/link";
import { Fragment } from "react";
import { usePathname } from "next/navigation";
import { Title, Tooltip } from "rizzui";
import { cn } from "@/utils/class-names";
import SimpleBar from "@/components/ui/simplebar";
import { menuItems } from "@/layouts/hydrogen/menu-items";

export default function Sidebar({
  className,
  collapsed = false,
}: {
  className?: string;
  /** tampilkan hanya ikon */
  collapsed?: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "fixed bottom-0 start-0 z-50 h-full border-e-2 border-gray-100 bg-white transition-[width] duration-200 dark:bg-gray-100/50",
        collapsed ? "w-[76px]" : "w-[270px] 2xl:w-72",
        className
      )}
    >
      <div
        className={cn(
          "sticky top-0 z-40 bg-gray-0/10 pb-5 pt-5 2xl:pt-6 dark:bg-gray-100/5",
          collapsed ? "px-3 text-center" : "px-6 2xl:px-8"
        )}
      >
        <Link
          href={"/"}
          aria-label="Beranda"
          className="text-gray-800 hover:text-gray-900"
        >
          {collapsed ? (
            <Title as="h4" className="!text-lg">
              JJ
            </Title>
          ) : (
            <>
              <Title as="h4" className="!text-lg">
                Jadwal&nbsp;Jaga
              </Title>
              <span className="text-xs font-normal text-gray-500">
                Telemedicine / DSO
              </span>
            </>
          )}
        </Link>
      </div>

      <SimpleBar className="h-[calc(100%-80px)]">
        <div className="mt-4 pb-3 3xl:mt-6">
          {menuItems.map((item, index) => {
            // item tanpa href dirender sebagai label kelompok
            if (!item?.href) {
              return collapsed ? (
                <hr
                  key={item.name + index}
                  className={cn(
                    "mx-4 border-gray-200",
                    index !== 0 ? "my-3" : "mb-3"
                  )}
                />
              ) : (
                <Title
                  key={item.name + index}
                  as="h6"
                  className={cn(
                    "mb-2 truncate px-6 text-xs font-normal uppercase tracking-widest text-gray-500 2xl:px-8",
                    index !== 0 && "mt-6 3xl:mt-7"
                  )}
                >
                  {item.name}
                </Title>
              );
            }

            const isActive = pathname === item.href;

            const link = (
              <Link
                href={item.href}
                aria-label={item.name}
                className={cn(
                  "group relative mx-3 my-0.5 flex items-center rounded-md py-2 font-medium capitalize lg:my-1 2xl:my-2",
                  collapsed ? "justify-center px-2" : "px-3 2xl:mx-5",
                  isActive
                    ? "before:top-2/5 text-primary before:absolute before:-start-3 before:block before:h-4/5 before:w-1 before:rounded-ee-md before:rounded-se-md before:bg-primary 2xl:before:-start-5"
                    : "text-gray-700 transition-colors duration-200 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-700/90"
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md [&>svg]:h-[20px] [&>svg]:w-[20px]",
                    !collapsed && "me-2",
                    isActive
                      ? "text-primary"
                      : "text-gray-800 dark:text-gray-500 dark:group-hover:text-gray-700"
                  )}
                >
                  {item.icon}
                </span>
                {!collapsed && <span className="truncate">{item.name}</span>}
              </Link>
            );

            return (
              <Fragment key={item.name + "-" + index}>
                {collapsed ? (
                  <Tooltip content={item.name} placement="right">
                    {link}
                  </Tooltip>
                ) : (
                  link
                )}
              </Fragment>
            );
          })}
        </div>
      </SimpleBar>
    </aside>
  );
}
