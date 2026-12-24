export function SiteFooter() {
  return (
    <footer className="bg-footer">
      <div className="container-site grid gap-8 py-12 sm:py-16 md:grid-cols-12 md:items-start">
        <div className="md:col-span-6">
          <p className="text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[40px] lg:text-[44px]">
            A report is a lead,
            <br />
            not proof.
          </p>
        </div>
        <div className="md:col-span-5 md:col-start-8">
          <h2 className="text-[15px] font-bold text-ink">
            Sources and credits
          </h2>
          <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-muted">
            <li>
              Map:{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="text-ink underline underline-offset-2 hover:text-river"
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
