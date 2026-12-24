import type { Metadata } from "next";
import { connection } from "next/server";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { isDemoMode } from "@/lib/demo-data";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dye Watch",
  description:
    "Photo reports of suspected dye wastewater in Dhaka's rivers, each checked by a person.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Read USE_DEMO_DATA on every request, so the badge always matches the data.
  await connection();
  const demo = isDemoMode();

  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col bg-paper font-sans text-ink antialiased">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2.5 focus:font-bold focus:text-ink focus:shadow-md"
        >
          Skip to content
        </a>
        {demo && (
          <p className="bg-demo px-4 py-2 text-center text-sm text-ink">
            <strong>Demo data</strong>. These reports are made up for testing.
          </p>
        )}
        <div className="relative flex flex-1 flex-col">
          <SiteHeader />
          <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
            {children}
          </main>
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
