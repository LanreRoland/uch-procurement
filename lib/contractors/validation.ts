const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cacPattern = /^[A-Za-z0-9\s/-]{3,50}$/;
const phonePattern = /^[+0-9()\-\s]{7,24}$/;

function requiredText(formData: FormData, name: string, label: string, min: number, max: number) {
  const value = String(formData.get(name) || "").trim();
  if (value.length < min || value.length > max) {
    throw new Error(`${label} must be between ${min} and ${max} characters.`);
  }
  return value;
}

export function validateRegistrationForm(formData: FormData) {
  const companyName = requiredText(formData, "company_name", "Company name", 2, 200);
  const rawCacNumber = requiredText(formData, "cac_number", "CAC number", 3, 50);
  const contactName = requiredText(formData, "contact_name", "Contact name", 2, 150);
  const contactEmail = requiredText(formData, "contact_email", "Contact email", 5, 254).toLowerCase();
  const contactPhone = requiredText(formData, "contact_phone", "Contact phone", 7, 24);
  const registeredAddress = requiredText(formData, "registered_address", "Registered address", 10, 500);

  if (!cacPattern.test(rawCacNumber)) throw new Error("Enter a valid CAC number.");
  const cacNumber = rawCacNumber.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cacNumber.length < 3 || cacNumber.length > 50) throw new Error("Enter a valid CAC number.");
  if (!emailPattern.test(contactEmail)) throw new Error("Enter a valid contact email address.");
  if (!phonePattern.test(contactPhone)) throw new Error("Enter a valid contact phone number.");

  return {
    company_name: companyName,
    cac_number: cacNumber,
    contact_name: contactName,
    contact_email: contactEmail,
    contact_phone: contactPhone,
    registered_address: registeredAddress,
  };
}

export function validatePassword(password: string) {
  if (password.length < 12) {
    throw new Error("Password must be at least 12 characters.");
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new Error("Password must include uppercase, lowercase, number, and symbol characters.");
  }
}

export function validateAccountEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (normalized.length > 254 || !emailPattern.test(normalized)) {
    throw new Error("Enter a valid email address.");
  }
  return normalized;
}
