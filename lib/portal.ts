export function isAdminPortal() {
  return process.env.PORTAL_MODE === "admin";
}

export function assertAdminPortal() {
  if (!isAdminPortal()) {
    throw new Error("Admin operations are not available on this host.");
  }
}

export function assertContractorPortal() {
  if (isAdminPortal()) {
    throw new Error("Contractor operations are not available on this host.");
  }
}
