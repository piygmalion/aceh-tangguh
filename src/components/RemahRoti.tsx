import type { ComponentProps } from "react";
import { Link } from "@/i18n/routing";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { TYPE_FLOOR_CLASS } from "@/lib/type-floor";
import { cn } from "@/lib/utils";

export type RemahRotiItem = {
  label: string;
  /** Tanpa href: induk menu yang tidak punya halaman sendiri (Data, Siaga). */
  href?: ComponentProps<typeof Link>["href"];
};

/**
 * Remah roti bersama halaman publik. Item terakhir adalah halaman ini
 * (aria-current="page"), pemisah disembunyikan dari pembaca layar.
 */
export function RemahRoti({
  items,
  current,
  className,
}: {
  items: RemahRotiItem[];
  current: string;
  className?: string;
}) {
  return (
    <Breadcrumb className={cn("mb-6", className)}>
      <BreadcrumbList className={cn("text-[var(--text-dim)]", TYPE_FLOOR_CLASS)}>
        {items.map((item) => (
          <li key={item.label} className="inline-flex items-center gap-1.5 sm:gap-2.5">
            {item.href ? (
              <Link
                href={item.href}
                className="underline-offset-4 transition-colors hover:text-[var(--text)] hover:underline"
              >
                {item.label}
              </Link>
            ) : (
              <span>{item.label}</span>
            )}
          </li>
        )).flatMap((el, i) => [
          el,
          <BreadcrumbSeparator key={`pisah-${i}`} />,
        ])}
        <BreadcrumbItem>
          <span aria-current="page" className="font-medium text-[var(--text)]">
            {current}
          </span>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
