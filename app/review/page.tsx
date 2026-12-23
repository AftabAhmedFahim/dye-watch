import type { Metadata } from "next";

export const metadata: Metadata = { title: "Review | Dye Watch" };

// PLACEHOLDER. Show no reports here until the login works.
export default function ReviewPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Review reports</h1>
      <p className="mt-2">
        The reviewer login will be here. It is not built yet.
      </p>
    </>
  );
}
