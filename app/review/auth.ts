import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createReviewAuthClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Reviewer login is not configured.");

  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot write cookies. Server Actions and routes can.
        }
      },
    },
  });
}

export function reviewerEmails() {
  return new Set(
    (process.env.REVIEWER_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export type Reviewer = {
  id: string;
  email: string;
};

export type ReviewerAuthResult =
  | { ok: true; reviewer: Reviewer }
  | { ok: false; reason: "unauthenticated" | "forbidden" };

export async function checkReviewerAuth(): Promise<ReviewerAuthResult> {
  const supabase = await createReviewAuthClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return { ok: false, reason: "unauthenticated" };
  }
  const email = data.user.email?.trim().toLowerCase();
  if (!email || !reviewerEmails().has(email)) {
    return { ok: false, reason: "forbidden" };
  }
  return { ok: true, reviewer: { id: data.user.id, email } };
}

export async function getReviewer(): Promise<Reviewer | null> {
  const result = await checkReviewerAuth();
  return result.ok ? result.reviewer : null;
}

/** Computes the next Buriganga outlet code, such as BG-004. */
export function nextOutletCode(existingCodes: string[]): string {
  const maxNumber = existingCodes.reduce((max, code) => {
    const match = /^BG-(\d+)$/.exec(code);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `BG-${String(maxNumber + 1).padStart(3, "0")}`;
}
