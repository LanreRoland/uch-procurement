"use server";

import { clearAdminSession, createAdminSession, verifyAdminCredentials } from "@/lib/cms/auth";
import { redirect } from "next/navigation";
import { RateLimitError, clearAuthRateLimit, enforceAuthRateLimit, rateLimitMessage } from "@/lib/security/rate-limit";
import { assertAdminPortal } from "@/lib/portal";

export async function loginAdminAction(_state: { error?: string } | null, formData: FormData) {
  const username = String(formData.get("username") || "");
  const password = String(formData.get("password") || "");

  try {
    assertAdminPortal();
    await enforceAuthRateLimit({ action: "admin-login", identifier: username, maximumAttempts: 6, windowSeconds: 15 * 60, blockSeconds: 60 * 60 });
    if (!verifyAdminCredentials(username, password)) {
      return { error: "Invalid username or password." };
    }

    await createAdminSession(username.trim());
    await clearAuthRateLimit("admin-login", username);
  } catch (error) {
    if (error instanceof RateLimitError) return { error: rateLimitMessage(error) };
    console.error("Admin login configuration error", error);
    return { error: "Admin login is temporarily unavailable. Please contact the site administrator." };
  }

  redirect("/admin?welcome=1");
}

export async function logoutAdminAction() {
  await clearAdminSession();
  redirect("/admin/login");
}
