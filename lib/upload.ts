import { createHash } from "crypto";

export const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

export async function validateUpload(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) throw new Error("Choose a document to upload.");
  if (value.size > MAX_UPLOAD_SIZE) throw new Error("Each document must be 5 MB or smaller.");
  const bytes = new Uint8Array(await value.arrayBuffer());
  const pdf = bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((item, index) => bytes[index] === item);
  const mime = pdf ? "application/pdf" : jpeg ? "image/jpeg" : png ? "image/png" : null;
  if (!mime) throw new Error("Documents must be genuine PDF, JPEG, or PNG files.");
  if (value.type && value.type.toLowerCase() !== mime) throw new Error("The file content does not match its file type.");
  return {
    bytes: Buffer.from(bytes),
    mime,
    size: value.size,
    originalName: value.name.replace(/[^A-Za-z0-9._ -]/g, "_").slice(0, 180) || "document",
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
