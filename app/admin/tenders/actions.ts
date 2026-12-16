"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool } from "@/lib/cms/db";
import { requireAdmin } from "@/lib/cms/auth";

function required(formData: FormData, name: string) {
  const value = String(formData.get(name) || "").trim();
  if (!value) throw new Error(`${name.replaceAll("_", " ")} is required.`);
  return value;
}

function lagosDateTime(formData: FormData, name: string) {
  const value = required(formData, name);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error(`${name.replaceAll("_", " ")} is invalid.`);
  const date = new Date(`${value}:00+01:00`);
  if (!Number.isFinite(date.getTime())) throw new Error(`${name.replaceAll("_", " ")} is invalid.`);
  return date;
}

export async function createTenderAction(formData: FormData) {
  const admin = await requireAdmin();
  const referenceNo = required(formData, "reference_no").toUpperCase();
  const title = required(formData, "title");
  const category = required(formData, "category");
  const department = required(formData, "department");
  const summary = required(formData, "summary");
  const description = required(formData, "description");
  const opensAt = lagosDateTime(formData, "opens_at");
  const deadline = lagosDateTime(formData, "deadline");
  const contactEmail = String(formData.get("contact_email") || "").trim() || null;
  const publish = formData.get("publish") === "on";
  const requirementTitles = formData.getAll("requirement_title").map(String);
  const requirementDescriptions = formData.getAll("requirement_description").map(String);
  const requirements = requirementTitles
    .map((item, index) => ({ title: item.trim(), description: requirementDescriptions[index]?.trim() || "" }))
    .filter((item) => item.title);
  if (requirements.length === 0) throw new Error("Add at least one submission requirement.");
  if (deadline.getTime() <= opensAt.getTime()) throw new Error("The deadline must be after the opening time.");

  const client = await getPool().connect();
  let id = "";
  try {
    await client.query("BEGIN");
    const tender = await client.query<{ id: string }>(
      `INSERT INTO tenders
        (reference_no, title, category, department, summary, description, status, opens_at, deadline, contact_email, created_by, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [referenceNo, title, category, department, summary, description, publish ? "open" : "draft", opensAt, deadline, contactEmail, admin.username, publish ? new Date() : null],
    );
    id = tender.rows[0].id;
    for (const [index, requirement] of requirements.entries()) {
      await client.query(
        `INSERT INTO tender_requirements (tender_id, title, description, required, sort_order)
         VALUES ($1, $2, $3, true, $4)`,
        [id, requirement.title, requirement.description, index],
      );
    }
    await client.query(
      `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail)
       VALUES ('administrator', $1, $2, 'tender', $3, $4)`,
      [admin.username, publish ? "tender_published" : "tender_created", id, referenceNo],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  revalidatePath("/tenders");
  revalidatePath("/admin/tenders");
  redirect(`/admin/tenders/${id}`);
}

export async function publishTenderAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("tender_id") || "");
  await getPool().query(
    `UPDATE tenders SET status = 'open', published_at = COALESCE(published_at, now()) WHERE id = $1`,
    [id],
  );
  await getPool().query(
    `INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id)
     VALUES ('administrator', $1, 'tender_published', 'tender', $2)`,
    [admin.username, id],
  );
  revalidatePath("/tenders");
  revalidatePath("/admin/tenders");
  redirect(`/admin/tenders/${id}`);
}

export async function changeTenderStatusAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("tender_id") || "");
  const status = String(formData.get("status") || "");
  if (!["open", "closed", "cancelled", "awarded"].includes(status)) throw new Error("Invalid tender status.");
  await getPool().query("UPDATE tenders SET status = $1, published_at = COALESCE(published_at, now()) WHERE id = $2", [status, id]);
  await getPool().query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'tender_status_changed', 'tender', $2, $3)`, [admin.username, id, status]);
  revalidatePath("/tenders");
  revalidatePath(`/tenders/${id}`);
  revalidatePath(`/admin/tenders/${id}`);
  redirect(`/admin/tenders/${id}`);
}

export async function addTenderAddendumAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("tender_id") || "");
  const title = required(formData, "addendum_title");
  const body = required(formData, "addendum_body");
  await getPool().query("INSERT INTO tender_addenda (tender_id, title, body, published_by) VALUES ($1, $2, $3, $4)", [id, title, body, admin.username]);
  await getPool().query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id, detail) VALUES ('administrator', $1, 'addendum_published', 'tender', $2, $3)`, [admin.username, id, title]);
  revalidatePath(`/tenders/${id}`);
  revalidatePath(`/admin/tenders/${id}`);
  redirect(`/admin/tenders/${id}`);
}

export async function updateTenderAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("tender_id") || "");
  const title = required(formData, "title");
  const category = required(formData, "category");
  const department = required(formData, "department");
  const summary = required(formData, "summary");
  const description = required(formData, "description");
  const opensAt = lagosDateTime(formData, "opens_at");
  const deadline = lagosDateTime(formData, "deadline");
  const contactEmail = String(formData.get("contact_email") || "").trim() || null;
  if (deadline.getTime() <= opensAt.getTime()) throw new Error("The deadline must be after the opening time.");
  await getPool().query(`UPDATE tenders SET title = $1, category = $2, department = $3, summary = $4, description = $5, opens_at = $6, deadline = $7, contact_email = $8 WHERE id = $9`, [title, category, department, summary, description, opensAt, deadline, contactEmail, id]);
  await getPool().query(`INSERT INTO procurement_audit_events (actor_type, actor_id, event_type, entity_type, entity_id) VALUES ('administrator', $1, 'tender_updated', 'tender', $2)`, [admin.username, id]);
  revalidatePath("/tenders");
  revalidatePath(`/tenders/${id}`);
  revalidatePath(`/admin/tenders/${id}`);
  redirect(`/admin/tenders/${id}`);
}
