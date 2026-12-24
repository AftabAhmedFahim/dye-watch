"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", text: "Map" },
  { href: "/report", text: "Report" },
  { href: "/review", text: "Review" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="container-site flex h-[72px] items-center justify-between gap-4">
        <Link
          href="/"
          className="text-[19px] font-extrabold tracking-[-0.025em] text-ink sm:text-[21px]"
        >
          Dye Watch
        </Link>
        <nav aria-label="Main" className="flex items-center gap-5 sm:gap-8">
          {links.map((link) => {
            const current = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-11 items-center text-[15px] text-ink transition-opacity ${
                  current
                    ? "font-bold"
                    : "font-medium opacity-85 hover:opacity-100"
                }`}
              >
                <span
                  className={`pb-1 ${
                    current
                      ? "border-b-[3px] border-ink"
                      : "border-b-[3px] border-transparent"
                  }`}
                >
                  {link.text}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
