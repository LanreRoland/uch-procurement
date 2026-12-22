const uuidPattern = "[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const safePathPatterns = [
  new RegExp(`^/tenders/${uuidPattern}$`, "i"),
  /^\/contractor\/dashboard$/,
  new RegExp(`^/contractor/bids/${uuidPattern}$`, "i"),
];

export function isUuid(value: string) {
  return new RegExp(`^${uuidPattern}$`, "i").test(value);
}

export function safeContractorReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;

  try {
    const url = new URL(value, "https://contractor.uch.invalid");
    if (url.origin !== "https://contractor.uch.invalid") return null;
    if (!safePathPatterns.some((pattern) => pattern.test(url.pathname))) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export function contractorAuthHref(mode: "login" | "register", returnTo: string) {
  const safeReturnTo = safeContractorReturnPath(returnTo);
  const base = `/contractor/${mode}`;
  return safeReturnTo ? `${base}?returnTo=${encodeURIComponent(safeReturnTo)}` : base;
}
