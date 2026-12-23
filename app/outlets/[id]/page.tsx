import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OUTLET_CODE_PATTERN } from "@/lib/types";

export const metadata: Metadata = { title: "Outlet | Dye Watch" };

// PLACEHOLDER. The [id] in the address is the outlet code, such as /outlets/BG-001,
// because public reports hold the code and not the database id.
export default async function OutletPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!OUTLET_CODE_PATTERN.test(id)) notFound();

  return (
    <>
      <h1 className="text-2xl font-bold">Outlet {id}</h1>
      <p className="mt-2">
        The approved reports for this outlet will be here. This page is not
        built yet.
      </p>
    </>
  );
}
