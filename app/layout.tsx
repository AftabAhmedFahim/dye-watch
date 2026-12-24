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

  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <SiteHeader demo={isDemoMode()} />
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 pb-12 pt-6 outline-none"
        >
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
