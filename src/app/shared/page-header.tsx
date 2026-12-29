"use client";

import Link from "next/link";
import { Title, Text } from "rizzui";
import cn from "@/utils/class-names";
import { PiCaretRightBold } from "react-icons/pi";

export type Crumb = { name: string; href?: string };

export default function PageHeader({
  title,
  description,
  breadcrumb = [],
  children,
  className,
}: {
  title: string;
  description?: string;
  breadcrumb?: Crumb[];
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-5 @container xs:-mt-2 lg:mb-7", className)}>
      <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
        <div className="min-w-0">
          <Title
            as="h2"
            className="mb-1 text-[22px] lg:text-2xl 4xl:text-[26px]"
          >
            {title}
          </Title>

          {breadcrumb.length > 0 && (
            <nav className="flex flex-wrap items-center gap-1 text-sm text-gray-500">
              {breadcrumb.map((item, index) => (
                <span key={item.name} className="flex items-center gap-1">
                  {index > 0 && (
                    <PiCaretRightBold className="h-3 w-3 text-gray-400" />
                  )}
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="hover:text-gray-900 hover:underline"
                    >
                      {item.name}
                    </Link>
                  ) : (
                    <span className="text-gray-700">{item.name}</span>
                  )}
                </span>
              ))}
            </nav>
          )}

          {description && (
            <Text className="mt-1 max-w-3xl text-sm text-gray-500">
              {description}
            </Text>
          )}
        </div>

        {children && (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {children}
          </div>
        )}
      </div>
    </header>
  );
}
