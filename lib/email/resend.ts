type RegistrationDecision = "approved" | "correction_required" | "declined";

interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function emailFrame(title: string, body: string, action?: { label: string; href: string }) {
  const actionHtml = action
    ? `<p style="margin:28px 0"><a href="${escapeHtml(action.href)}" style="background:#004D29;color:#fff;text-decoration:none;padding:12px 18px;border-radius:6px;font-weight:700;display:inline-block">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f6f5;font-family:Arial,sans-serif;color:#1f2937"><div style="max-width:620px;margin:0 auto;padding:32px 16px"><div style="background:#004D29;color:#fff;padding:20px 24px;border-top:4px solid #C9A227"><strong>University College Hospital</strong><br><span style="font-size:12px;opacity:.75">Procurement Portal</span></div><div style="background:#fff;border:1px solid #e5e7eb;padding:28px 24px"><h1 style="font-family:Georgia,serif;font-size:24px;color:#004D29;margin:0 0 18px">${escapeHtml(title)}</h1>${body}${actionHtml}<p style="font-size:12px;line-height:1.6;color:#6b7280;margin-top:28px">This is an automated message from the UCH Procurement Portal. Do not send confidential bid documents by email.</p></div></div></body></html>`;
}

async function sendEmail(message: EmailMessage) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    console.info("Transactional email skipped: Resend is not configured.");
    return false;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(message.to) ? message.to : [message.to],
        subject: message.subject,
        html: message.html,
      }),
    });
    if (!response.ok) {
      console.error("Resend delivery failed", { status: response.status });
      return false;
    }
    return true;
  } catch (error) {
    console.error("Resend delivery failed", {
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}

export async function sendRegistrationSubmittedEmail(input: {
  to: string;
  companyName: string;
}) {
  const portalUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app"}/contractor/dashboard`;
  return sendEmail({
    to: input.to,
    subject: "UCH contractor registration received",
    html: emailFrame(
      "Registration received",
      `<p style="line-height:1.7">The contractor registration for <strong>${escapeHtml(input.companyName)}</strong> has been submitted successfully and is awaiting procurement review.</p><p style="line-height:1.7">You will receive another email when a decision or correction request is recorded.</p>`,
      { label: "View registration status", href: portalUrl },
    ),
  });
}

export async function sendProcurementReviewAlert(input: {
  to: string;
  companyName: string;
  cacNumber: string;
  userId: string;
}) {
  const reviewUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app"}/admin/contractors/${input.userId}`;
  return sendEmail({
    to: input.to,
    subject: `Contractor registration awaiting review: ${input.companyName}`,
    html: emailFrame(
      "Registration awaiting review",
      `<p style="line-height:1.7"><strong>${escapeHtml(input.companyName)}</strong> submitted a contractor registration.</p><p style="line-height:1.7">CAC number: <strong>${escapeHtml(input.cacNumber)}</strong></p>`,
      { label: "Review contractor", href: reviewUrl },
    ),
  });
}

export async function sendRegistrationDecisionEmail(input: {
  to: string;
  companyName: string;
  decision: RegistrationDecision;
  reason?: string | null;
}) {
  const portalUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app"}/contractor/dashboard`;
  const decisionCopy = {
    approved: { title: "Registration approved", subject: "UCH contractor registration approved", message: "Your company registration has been verified and approved." },
    correction_required: { title: "Registration correction required", subject: "Action required: update your UCH contractor registration", message: "The procurement team requested corrections to your registration." },
    declined: { title: "Registration decision", subject: "UCH contractor registration decision", message: "Your company registration was not approved." },
  }[input.decision];
  const reason = input.reason
    ? `<div style="background:#f9fafb;border-left:4px solid #C9A227;padding:14px 16px;margin:18px 0"><strong>Review feedback</strong><p style="white-space:pre-wrap;line-height:1.6;margin:8px 0 0">${escapeHtml(input.reason)}</p></div>`
    : "";
  return sendEmail({
    to: input.to,
    subject: decisionCopy.subject,
    html: emailFrame(
      decisionCopy.title,
      `<p style="line-height:1.7">Regarding <strong>${escapeHtml(input.companyName)}</strong>: ${decisionCopy.message}</p>${reason}`,
      { label: input.decision === "correction_required" ? "Update registration" : "View decision", href: portalUrl },
    ),
  });
}

export async function sendPasswordResetEmail(input: { to: string; resetUrl: string }) {
  return sendEmail({
    to: input.to,
    subject: "Reset your UCH contractor portal password",
    html: emailFrame(
      "Reset contractor password",
      `<p style="line-height:1.7">A password reset was requested for your UCH Procurement contractor account. This secure link expires in 30 minutes. If you did not request it, ignore this email.</p>`,
      { label: "Reset password", href: input.resetUrl },
    ),
  });
}

export async function sendBidSubmittedEmail(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  const portalUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app"}/contractor/bids/${input.bidId}`;
  return sendEmail({
    to: input.to,
    subject: `UCH bid receipt: ${input.receipt}`,
    html: emailFrame("Bid submitted successfully", `<p style="line-height:1.7"><strong>${escapeHtml(input.companyName)}</strong> submitted a bid for <strong>${escapeHtml(input.tenderTitle)}</strong>.</p><p style="line-height:1.7">Receipt number: <strong>${escapeHtml(input.receipt)}</strong></p>`, { label: "View submission", href: portalUrl }),
  });
}

export async function sendBidReviewEmail(input: { to: string; tenderTitle: string; status: string; bidId: string }) {
  const portalUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app"}/contractor/bids/${input.bidId}`;
  return sendEmail({
    to: input.to,
    subject: `UCH bid review update: ${input.tenderTitle}`,
    html: emailFrame("Bid review updated", `<p style="line-height:1.7">Your submission for <strong>${escapeHtml(input.tenderTitle)}</strong> is now marked <strong>${escapeHtml(input.status.replaceAll("_", " "))}</strong>. Sign in to read the document-level feedback.</p>`, { label: "View review feedback", href: portalUrl }),
  });
}

export async function sendBidAdminAlert(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  const reviewUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app"}/admin/bids/${input.bidId}`;
  return sendEmail({
    to: input.to,
    subject: `Bid awaiting review: ${input.companyName}`,
    html: emailFrame("Bid awaiting review", `<p style="line-height:1.7"><strong>${escapeHtml(input.companyName)}</strong> submitted a bid for <strong>${escapeHtml(input.tenderTitle)}</strong>.</p><p style="line-height:1.7">Receipt: <strong>${escapeHtml(input.receipt)}</strong></p>`, { label: "Review bid", href: reviewUrl }),
  });
}
