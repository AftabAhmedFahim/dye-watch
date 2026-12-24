export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 text-sm sm:grid-cols-[1fr_2fr]">
        <div>
          <p className="font-bold text-river">Dye Watch</p>
          <p className="mt-1">A report is a lead, not proof.</p>
        </div>
        <div>
          <h2 className="font-bold">Sources and credits</h2>
          <ul className="mt-1 space-y-1 text-muted">
            <li>
              Map:{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                © OpenStreetMap contributors
              </a>
            </li>
            <li>
              River colour: contains modified Copernicus Sentinel data 2026
            </li>
            <li>
              Photo labels: suggested by Google Gemini, then checked by a person
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
