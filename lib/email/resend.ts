import {
  adminBidAlertTemplate,
  adminRegistrationAlertTemplate,
  bidReviewTemplate,
  bidSubmittedTemplate,
  passwordResetTemplate,
  registrationDecisionTemplate,
  registrationSubmittedTemplate,
  type EmailTemplate,
} from "@/lib/email/templates";

type RegistrationDecision = "approved" | "correction_required" | "declined";

interface EmailMessage {
  to: string | string[];
  template: EmailTemplate;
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
        subject: message.template.subject,
        html: message.template.html,
        text: message.template.text,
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
  return sendEmail({
    to: input.to,
    template: registrationSubmittedTemplate(input),
  });
}

export async function sendProcurementReviewAlert(input: {
  to: string;
  companyName: string;
  cacNumber: string;
  userId: string;
}) {
  return sendEmail({
    to: input.to,
    template: adminRegistrationAlertTemplate(input),
  });
}

export async function sendRegistrationDecisionEmail(input: {
  to: string;
  companyName: string;
  decision: RegistrationDecision;
  reason?: string | null;
}) {
  return sendEmail({
    to: input.to,
    template: registrationDecisionTemplate(input),
  });
}

export async function sendPasswordResetEmail(input: { to: string; resetUrl: string }) {
  return sendEmail({
    to: input.to,
    template: passwordResetTemplate(input),
  });
}

export async function sendBidSubmittedEmail(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return sendEmail({
    to: input.to,
    template: bidSubmittedTemplate(input),
  });
}

export async function sendBidReviewEmail(input: { to: string; tenderTitle: string; status: string; bidId: string }) {
  return sendEmail({
    to: input.to,
    template: bidReviewTemplate(input),
  });
}

export async function sendBidAdminAlert(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return sendEmail({
    to: input.to,
    template: adminBidAlertTemplate(input),
  });
}
