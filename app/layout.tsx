import type { Metadata } from "next";
import { connection } from "next/server";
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
      <body className="min-h-dvh font-sans antialiased">
        <SiteHeader demo={isDemoMode()} />
        <main className="mx-auto w-full max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
