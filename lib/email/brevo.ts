import {
  accountCreatedTemplate,
  adminBidAlertTemplate,
  adminRegistrationAlertTemplate,
  bidReviewTemplate,
  bidSubmittedTemplate,
  documentsAdminAlertTemplate,
  documentsDecisionTemplate,
  documentsSubmittedTemplate,
  passwordResetTemplate,
  procurementMessageTemplate,
  registrationDecisionTemplate,
  registrationSubmittedTemplate,
  type EmailTemplate,
} from "@/lib/email/templates";
import { procurementContact } from "@/lib/site";

type RegistrationDecision = "approved" | "correction_required" | "declined";

interface EmailMessage {
  to: string | string[];
  template: EmailTemplate;
}

async function sendEmail(message: EmailMessage) {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.BREVO_FROM_EMAIL;
  const fromName = process.env.BREVO_FROM_NAME || "UCH Procurement";
  if (!apiKey || !fromEmail) {
    console.info("Transactional email skipped: Brevo is not configured.");
    return false;
  }

  try {
    const recipients = Array.isArray(message.to) ? message.to : [message.to];
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: recipients.map((email) => ({ email })),
        replyTo: { name: "UCH Procurement", email: process.env.BREVO_REPLY_TO_EMAIL || procurementContact.email },
        subject: message.template.subject,
        htmlContent: message.template.html,
        textContent: message.template.text,
        tags: ["uch-procurement", "transactional"],
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("Brevo delivery failed", { status: response.status });
      return false;
    }
    return true;
  } catch (error) {
    console.error("Brevo delivery failed", {
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}

export function sendAccountCreatedEmail(input: { to: string; name?: string }) {
  return sendEmail({ to: input.to, template: accountCreatedTemplate(input) });
}

export function sendRegistrationSubmittedEmail(input: { to: string; companyName: string }) {
  return sendEmail({ to: input.to, template: registrationSubmittedTemplate(input) });
}

export function sendProcurementReviewAlert(input: { to: string; companyName: string; cacNumber: string; userId: string }) {
  return sendEmail({ to: input.to, template: adminRegistrationAlertTemplate(input) });
}

export function sendRegistrationDecisionEmail(input: { to: string; companyName: string; decision: RegistrationDecision; reason?: string | null }) {
  return sendEmail({ to: input.to, template: registrationDecisionTemplate(input) });
}

export function sendPasswordResetEmail(input: { to: string; resetUrl: string }) {
  return sendEmail({ to: input.to, template: passwordResetTemplate(input) });
}

export function sendBidSubmittedEmail(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return sendEmail({ to: input.to, template: bidSubmittedTemplate(input) });
}

export function sendDocumentsSubmittedEmail(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return sendEmail({ to: input.to, template: documentsSubmittedTemplate(input) });
}

export function sendDocumentsAdminAlert(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return sendEmail({ to: input.to, template: documentsAdminAlertTemplate(input) });
}

export function sendDocumentsDecisionEmail(input: { to: string; tenderTitle: string; approved: boolean; bidId: string; reason?: string | null; resubmissionAllowed?: boolean }) {
  return sendEmail({ to: input.to, template: documentsDecisionTemplate(input) });
}

export function sendBidReviewEmail(input: { to: string; tenderTitle: string; status: string; bidId: string; reason?: string | null }) {
  return sendEmail({ to: input.to, template: bidReviewTemplate(input) });
}

export function sendBidAdminAlert(input: { to: string; companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return sendEmail({ to: input.to, template: adminBidAlertTemplate(input) });
}

export function sendProcurementMessageEmail(input: { to: string; senderLabel: string; tenderTitle: string; excerpt: string; actionUrl: string }) {
  return sendEmail({ to: input.to, template: procurementMessageTemplate(input) });
}
