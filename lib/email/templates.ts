import { procurementContact } from "@/lib/site";

export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

interface TemplateContent {
  subject: string;
  preheader: string;
  title: string;
  greeting?: string;
  paragraphs: string[];
  details?: Array<{ label: string; value: string }>;
  callout?: { title: string; text: string; tone?: "green" | "amber" | "red" | "blue" };
  action?: { label: string; href: string };
}

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://uch-procurement.vercel.app").replace(/\/$/, "");

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderTemplate(content: TemplateContent): EmailTemplate {
  const greeting = content.greeting ? `<p style="margin:0 0 18px;line-height:1.7">Dear ${escapeHtml(content.greeting)},</p>` : "";
  const paragraphs = content.paragraphs.map((paragraph) => `<p style="margin:0 0 16px;line-height:1.7">${escapeHtml(paragraph)}</p>`).join("");
  const details = content.details?.length
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0;border:1px solid #dbe5df;border-radius:8px;border-collapse:separate;overflow:hidden">${content.details.map((item, index) => `<tr><td style="width:34%;padding:11px 14px;background:${index % 2 ? "#ffffff" : "#f5f8f6"};border-bottom:${index === content.details!.length - 1 ? "0" : "1px solid #e5ebe7"};font-size:13px;color:#64748b">${escapeHtml(item.label)}</td><td style="padding:11px 14px;background:${index % 2 ? "#ffffff" : "#f5f8f6"};border-bottom:${index === content.details!.length - 1 ? "0" : "1px solid #e5ebe7"};font-size:14px;font-weight:700;color:#172033">${escapeHtml(item.value)}</td></tr>`).join("")}</table>`
    : "";
  const calloutColors = {
    green: { border: "#08783e", background: "#edf9f2", text: "#075b31" },
    amber: { border: "#c69214", background: "#fff8e6", text: "#704d00" },
    red: { border: "#c53030", background: "#fff1f1", text: "#8b1d1d" },
    blue: { border: "#2563eb", background: "#eff6ff", text: "#1e40af" },
  };
  const tone = calloutColors[content.callout?.tone || "blue"];
  const callout = content.callout
    ? `<div style="margin:22px 0;padding:15px 17px;border-left:4px solid ${tone.border};background:${tone.background};color:${tone.text}"><strong>${escapeHtml(content.callout.title)}</strong><p style="margin:6px 0 0;line-height:1.6;white-space:pre-wrap">${escapeHtml(content.callout.text)}</p></div>`
    : "";
  const action = content.action
    ? `<p style="margin:28px 0 18px"><a href="${escapeHtml(content.action.href)}" style="display:inline-block;border-radius:7px;background:#005b32;color:#ffffff;padding:13px 20px;font-weight:700;text-decoration:none">${escapeHtml(content.action.label)}</a></p><p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#64748b">If the button does not work, copy this address into your browser:<br><a href="${escapeHtml(content.action.href)}" style="color:#005b32;word-break:break-all">${escapeHtml(content.action.href)}</a></p>`
    : "";
  const textDetails = content.details?.map((item) => `${item.label}: ${item.value}`).join("\n") || "";
  const textCallout = content.callout ? `${content.callout.title}\n${content.callout.text}` : "";
  const textAction = content.action ? `${content.action.label}: ${content.action.href}` : "";
  const text = [content.greeting ? `Dear ${content.greeting},` : "", ...content.paragraphs, textDetails, textCallout, textAction, `Questions: ${procurementContact.email}`, "University College Hospital, Ibadan — Procurement Portal"].filter(Boolean).join("\n\n");

  return {
    subject: content.subject,
    text,
    html: `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(content.subject)}</title></head><body style="margin:0;background:#eef2ef;font-family:Arial,Helvetica,sans-serif;color:#263238"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(content.preheader)}</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2ef"><tr><td align="center" style="padding:30px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px"><tr><td style="border-top:5px solid #d2a62a;border-radius:10px 10px 0 0;background:#005b32;padding:20px 26px"><img src="${siteUrl()}/logo.jpg" width="150" alt="University College Hospital, Ibadan" style="display:block;width:150px;max-width:100%;height:auto"><p style="margin:10px 0 0;color:#d6e8de;font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase">Procurement Portal</p></td></tr><tr><td style="border:1px solid #dbe5df;border-top:0;background:#ffffff;padding:30px 26px"><h1 style="margin:0 0 20px;color:#003f23;font-family:Georgia,serif;font-size:25px;line-height:1.25">${escapeHtml(content.title)}</h1>${greeting}${paragraphs}${details}${callout}${action}<p style="margin:28px 0 0;border-top:1px solid #e5ebe7;padding-top:20px;font-size:12px;line-height:1.7;color:#6b7280">For assistance, contact <a href="mailto:${escapeHtml(procurementContact.email)}" style="color:#005b32">${escapeHtml(procurementContact.email)}</a>.</p></td></tr><tr><td style="border-radius:0 0 10px 10px;background:#e3ebe6;padding:18px 26px;font-size:11px;line-height:1.65;color:#52615a"><strong>Confidentiality notice:</strong> This message is intended for the named recipient and may contain procurement-related information. If you received it in error, please delete it and notify UCH Procurement. This is an automated notification; do not email bid documents in reply.<br><br>University College Hospital, Queen Elizabeth Road, Ibadan, Nigeria.</td></tr></table></td></tr></table></body></html>`,
  };
}

export function accountCreatedTemplate(input: { name?: string }) {
  return renderTemplate({
    subject: "Welcome to the UCH Contractor Portal",
    preheader: "Your UCH contractor account has been created.",
    title: "Contractor account created",
    greeting: input.name,
    paragraphs: ["Your account on the UCH Procurement Contractor Portal has been created successfully.", "Complete your company registration and upload the required company document before submitting it for verification."],
    action: { label: "Complete company registration", href: `${siteUrl()}/contractor/dashboard` },
  });
}

export function passwordResetTemplate(input: { resetUrl: string }) {
  return renderTemplate({
    subject: "Reset your UCH contractor portal password",
    preheader: "Use this link within 30 minutes to reset your password.",
    title: "Reset your contractor password",
    paragraphs: ["A password reset was requested for your UCH Procurement contractor account.", "Use the button below within 30 minutes. If you did not request this change, you can ignore this message."],
    callout: { title: "Time-sensitive link", text: "This password reset link expires 30 minutes after it was requested.", tone: "amber" },
    action: { label: "Reset password", href: input.resetUrl },
  });
}

export function registrationSubmittedTemplate(input: { companyName: string }) {
  return renderTemplate({
    subject: "UCH contractor registration received",
    preheader: `Registration received for ${input.companyName}.`,
    title: "Registration received",
    paragraphs: [`The contractor registration for ${input.companyName} has been submitted successfully.`, "The Procurement Department will review the company information and uploaded document. You will be notified when a decision or correction request is recorded."],
    details: [{ label: "Company", value: input.companyName }, { label: "Status", value: "Pending review" }],
    callout: { title: "No further action required", text: "You may monitor the registration status from your contractor dashboard.", tone: "blue" },
    action: { label: "View registration status", href: `${siteUrl()}/contractor/dashboard` },
  });
}

export function registrationDecisionTemplate(input: { companyName: string; decision: "approved" | "correction_required" | "declined"; reason?: string | null }) {
  const copy = {
    approved: { subject: "UCH contractor registration approved", title: "Registration approved", message: "Your company registration has been verified and approved. You may now participate in eligible procurement opportunities.", label: "Browse opportunities", tone: "green" as const },
    correction_required: { subject: "Action required: update your UCH contractor registration", title: "Registration correction required", message: "The Procurement Department requires changes before the company registration can be approved.", label: "Update registration", tone: "amber" as const },
    declined: { subject: "UCH contractor registration decision", title: "Registration not approved", message: "Your company registration was not approved following review.", label: "View decision", tone: "red" as const },
  }[input.decision];
  return renderTemplate({
    subject: copy.subject,
    preheader: `${copy.title} for ${input.companyName}.`,
    title: copy.title,
    paragraphs: [`Regarding ${input.companyName}: ${copy.message}`],
    details: [{ label: "Company", value: input.companyName }, { label: "Decision", value: copy.title }],
    callout: input.reason ? { title: "Review feedback", text: input.reason, tone: copy.tone } : undefined,
    action: { label: copy.label, href: input.decision === "approved" ? `${siteUrl()}/tenders` : `${siteUrl()}/contractor/dashboard` },
  });
}

export function adminRegistrationAlertTemplate(input: { companyName: string; cacNumber: string; userId: string }) {
  return renderTemplate({
    subject: `Contractor registration awaiting review: ${input.companyName}`,
    preheader: `${input.companyName} submitted a contractor registration.`,
    title: "Registration awaiting review",
    paragraphs: ["A contractor has completed and submitted a company registration for procurement review."],
    details: [{ label: "Company", value: input.companyName }, { label: "CAC number", value: input.cacNumber }, { label: "Status", value: "Pending review" }],
    action: { label: "Review contractor", href: `${siteUrl()}/admin/contractors/${encodeURIComponent(input.userId)}` },
  });
}

export function bidSubmittedTemplate(input: { companyName: string; tenderTitle: string; reference?: string; receipt: string; bidId: string }) {
  return renderTemplate({
    subject: `UCH bid receipt: ${input.receipt}`,
    preheader: `Bid ${input.receipt} was submitted successfully.`,
    title: "Bid submitted successfully",
    paragraphs: [`${input.companyName} has successfully submitted a bid.`, "Keep this email and receipt number as evidence of submission."],
    details: [{ label: "Company", value: input.companyName }, ...(input.reference ? [{ label: "Opportunity reference", value: input.reference }] : []), { label: "Opportunity", value: input.tenderTitle }, { label: "Receipt number", value: input.receipt }, { label: "Status", value: "Submitted" }],
    callout: { title: "Submission locked", text: "The submitted bid is locked while it is awaiting procurement review.", tone: "green" },
    action: { label: "View submission", href: `${siteUrl()}/contractor/bids/${encodeURIComponent(input.bidId)}` },
  });
}

export function documentsSubmittedTemplate(input: { companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return renderTemplate({
    subject: `Supporting documents received: ${input.receipt}`,
    preheader: `Supporting documents for ${input.tenderTitle} were submitted for review.`,
    title: "Supporting documents submitted",
    paragraphs: [`${input.companyName} submitted the required supporting documents for review.`, "This is not the final bid submission. You will be notified when the document package is approved or declined."],
    details: [{ label: "Company", value: input.companyName }, { label: "Opportunity", value: input.tenderTitle }, { label: "Document receipt", value: input.receipt }, { label: "Stage", value: "Supporting-document review" }],
    action: { label: "Track document review", href: `${siteUrl()}/contractor/bids/${encodeURIComponent(input.bidId)}` },
  });
}

export function documentsAdminAlertTemplate(input: { companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return renderTemplate({
    subject: `Documents awaiting review: ${input.companyName}`,
    preheader: `${input.companyName} submitted supporting documents for ${input.tenderTitle}.`,
    title: "Supporting documents awaiting review",
    paragraphs: ["A contractor submitted a complete supporting-document package. This is not yet a final bid."],
    details: [{ label: "Company", value: input.companyName }, { label: "Opportunity", value: input.tenderTitle }, { label: "Document receipt", value: input.receipt }],
    action: { label: "Review documents", href: `${(process.env.ADMIN_PORTAL_URL || "https://admin-uchprocurement.vercel.app").replace(/\/$/, "")}/admin/bids/${encodeURIComponent(input.bidId)}` },
  });
}

export function documentsDecisionTemplate(input: { tenderTitle: string; approved: boolean; bidId: string; reason?: string | null; resubmissionAllowed?: boolean }) {
  const canResubmit = !input.approved && input.resubmissionAllowed === true;
  return renderTemplate({
    subject: input.approved ? `Supporting documents approved: ${input.tenderTitle}` : canResubmit ? `Final document correction required: ${input.tenderTitle}` : `Document application closed: ${input.tenderTitle}`,
    preheader: input.approved ? "Your supporting documents were approved. Prepare your Technical Proposal." : canResubmit ? "Your supporting documents were declined. One final resubmission is available." : "Your second supporting-document submission was declined and is now closed.",
    title: input.approved ? "Supporting documents approved" : canResubmit ? "One final resubmission available" : "Supporting-document application closed",
    paragraphs: input.approved
      ? ["The complete supporting-document package has been approved.", "You may now prepare the Technical Proposal for its separate evaluation. Financial submission remains locked until the technical stage is approved."]
      : canResubmit
        ? ["The supporting-document package was not approved.", "You may replace the relevant documents and resubmit the complete package one final time. A second decline will permanently close this application."]
        : ["The resubmitted supporting-document package was not approved.", "The permitted resubmission has been used. You can no longer reapply to this procurement opportunity."],
    details: [{ label: "Opportunity", value: input.tenderTitle }, { label: "Next stage", value: input.approved ? "Technical evaluation" : canResubmit ? "Final document resubmission" : "Application closed" }],
    callout: input.reason ? { title: "Procurement feedback", text: input.reason, tone: "red" } : input.approved ? { title: "Important", text: "Submit the Technical Proposal first. The Financial Proposal becomes available only after technical approval.", tone: "amber" } : undefined,
    action: { label: input.approved ? "Prepare Technical Proposal" : canResubmit ? "Correct supporting documents" : "View final decision", href: `${siteUrl()}/contractor/bids/${encodeURIComponent(input.bidId)}` },
  });
}

export function bidReviewTemplate(input: { tenderTitle: string; status: string; bidId: string; reason?: string | null }) {
  const status = input.status.replaceAll("_", " ");
  const titles: Record<string, string> = {
    technical_submitted: "Technical Proposal submitted",
    technical_approved: "Technical evaluation approved",
    technical_declined: "Technical revision required",
    financial_declined: "Final financial evaluation declined",
    awarded: "Contract awarded",
  };
  const tone = ["awarded", "technical_approved"].includes(input.status) ? "green" : input.status.endsWith("declined") ? "red" : input.status === "clarification_required" ? "amber" : "blue";
  return renderTemplate({
    subject: `UCH bid review update: ${input.tenderTitle}`,
    preheader: `Your bid status is now ${status}.`,
    title: titles[input.status] || (input.status === "clarification_required" ? "Clarification required" : "Bid review updated"),
    paragraphs: [`The review status of your submission for ${input.tenderTitle} has changed.`],
    details: [{ label: "Opportunity", value: input.tenderTitle }, { label: "Current status", value: status }],
    callout: input.reason ? { title: "Procurement feedback", text: input.reason, tone } : { title: "Review update", text: input.status === "awarded" ? "Your final Financial Proposal was approved and the contract has been awarded to your company." : "Sign in to view the evaluation stage and next action.", tone },
    action: { label: input.status === "clarification_required" ? "Respond to clarification" : "View review details", href: `${siteUrl()}/contractor/bids/${encodeURIComponent(input.bidId)}` },
  });
}

export function adminBidAlertTemplate(input: { companyName: string; tenderTitle: string; receipt: string; bidId: string }) {
  return renderTemplate({
    subject: `Bid awaiting review: ${input.companyName}`,
    preheader: `${input.companyName} submitted a bid for ${input.tenderTitle}.`,
    title: "Bid awaiting review",
    paragraphs: ["A contractor bid has been submitted and is ready for procurement review."],
    details: [{ label: "Company", value: input.companyName }, { label: "Opportunity", value: input.tenderTitle }, { label: "Receipt", value: input.receipt }],
    action: { label: "Review bid", href: `${siteUrl()}/admin/bids/${encodeURIComponent(input.bidId)}` },
  });
}

export function procurementMessageTemplate(input: { senderLabel: string; tenderTitle: string; excerpt: string; actionUrl: string }) {
  return renderTemplate({
    subject: `New procurement message: ${input.tenderTitle}`,
    preheader: `${input.senderLabel} sent a message about ${input.tenderTitle}.`,
    title: "New procurement message",
    paragraphs: [`${input.senderLabel} sent a secure message concerning the following bid.`],
    details: [{ label: "Opportunity", value: input.tenderTitle }, { label: "Sender", value: input.senderLabel }],
    callout: { title: "Message preview", text: input.excerpt, tone: "blue" },
    action: { label: "Open secure conversation", href: input.actionUrl },
  });
}

export function tenderAddendumTemplate(input: { contractorName?: string; tenderTitle: string; reference: string; addendumTitle: string; summary: string; tenderId: string }) {
  return renderTemplate({
    subject: `Addendum published: ${input.reference}`,
    preheader: `A new addendum has been published for ${input.tenderTitle}.`,
    title: "Tender addendum published",
    greeting: input.contractorName,
    paragraphs: ["A new addendum has been published for an opportunity relevant to your contractor account."],
    details: [{ label: "Reference", value: input.reference }, { label: "Opportunity", value: input.tenderTitle }, { label: "Addendum", value: input.addendumTitle }],
    callout: { title: "Addendum summary", text: input.summary, tone: "amber" },
    action: { label: "Read the addendum", href: `${siteUrl()}/tenders/${encodeURIComponent(input.tenderId)}` },
  });
}

export function tenderDeadlineChangedTemplate(input: { contractorName?: string; tenderTitle: string; reference: string; previousDeadline: string; newDeadline: string; tenderId: string }) {
  return renderTemplate({
    subject: `Submission deadline updated: ${input.reference}`,
    preheader: `The deadline for ${input.tenderTitle} has changed.`,
    title: "Tender deadline updated",
    greeting: input.contractorName,
    paragraphs: ["The submission deadline for the following procurement opportunity has been changed."],
    details: [{ label: "Reference", value: input.reference }, { label: "Opportunity", value: input.tenderTitle }, { label: "Previous deadline", value: input.previousDeadline }, { label: "New deadline", value: input.newDeadline }],
    callout: { title: "Important", text: "Use the new deadline when planning and submitting your bid.", tone: "amber" },
    action: { label: "View opportunity", href: `${siteUrl()}/tenders/${encodeURIComponent(input.tenderId)}` },
  });
}
