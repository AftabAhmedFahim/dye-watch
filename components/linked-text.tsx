import { linkifyLicenses } from "@/lib/river-palette";

export function LinkedLicenseText({ text }: { text: string }) {
  const segments = linkifyLicenses(text);
  return (
    <>
      {segments.map((seg, i) =>
        seg.type === "link" ? (
          <a
            key={i}
            href={seg.href}
            target="_blank"
            rel="noreferrer"
            className="text-ink underline underline-offset-2 hover:text-river"
          >
            {seg.text}
          </a>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}
