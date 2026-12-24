"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", text: "Map" },
  { href: "/report", text: "Report" },
  { href: "/review", text: "Review" },
];

export function SiteHeader({ demo }: { demo: boolean }) {
  const pathname = usePathname();

  return (
    <header className="border-b border-line bg-white">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:flex focus:min-h-11 focus:items-center focus:px-4 focus:font-semibold focus:text-river"
      >
        Skip to content
      </a>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4">
        <Link
          href="/"
          className="flex min-h-14 items-center text-xl font-extrabold tracking-tight text-river"
        >
          Dye Watch
        </Link>
        <nav aria-label="Main" className="-mx-3 flex">
          {links.map((link) => {
            const current = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-14 items-center border-b-4 border-t-4 border-t-transparent px-3 ${
                  current
                    ? "border-b-river font-semibold text-river"
                    : "border-b-transparent hover:border-b-line"
                }`}
              >
                {link.text}
              </Link>
            );
          })}
        </nav>
      </div>
      {demo && (
        <p className="bg-demo px-4 py-2 text-center text-sm">
          <strong>Demo data</strong>. These reports are made up for testing.
        </p>
      )}
    </header>
  );
}
