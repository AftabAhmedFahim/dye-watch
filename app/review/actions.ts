"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createReviewAuthClient, reviewerEmails } from "./auth";

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});

export async function signInReviewer(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    redirect("/review?error=Enter%20a%20valid%20email%20and%20password");
  }

  let supabase;
  try {
    supabase = await createReviewAuthClient();
  } catch {
    redirect("/review?error=Reviewer%20sign-in%20is%20not%20configured");
  }

  const email = parsed.data.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });
  if (error || !data.user) {
    redirect("/review?error=Sign-in%20failed");
  }

  const signedInEmail = data.user.email?.trim().toLowerCase();
  if (!signedInEmail || !reviewerEmails().has(signedInEmail)) {
    await supabase.auth.signOut();
    redirect("/review?error=This%20account%20cannot%20review%20reports");
  }

  redirect("/review");
}

export async function signOutReviewer() {
  try {
    const supabase = await createReviewAuthClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore missing configuration on sign-out and return to the login view.
  }
  redirect("/review");
}
