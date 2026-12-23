import Link from "next/link";

const links = [
  { href: "/", text: "Map" },
  { href: "/report", text: "Report" },
  { href: "/review", text: "Review" },
];

export function SiteHeader({ demo }: { demo: boolean }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-1">
        <Link href="/" className="py-3 text-lg font-bold text-river">
          Dye Watch
        </Link>
        <nav aria-label="Main" className="-mx-3 flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-3 py-3 underline-offset-4 hover:underline"
            >
              {link.text}
            </Link>
          ))}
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
