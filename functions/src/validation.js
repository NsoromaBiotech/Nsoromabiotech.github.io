import { DateTime, IANAZone } from "luxon";

export const INTERESTS = {
  "strategic-consulting": "Strategy", bioinformatics: "Bioinformatics & research",
  cheminformatics: "Cheminformatics", pipelines: "Pipelines", "software-ai": "Software, AI & data",
  "hpc-cloud": "HPC & cloud", "training-support": "Training & support", fluxlab: "FluxLab",
  genoflow: "GenoFlow", academy: "Nsoroma Academy", general: "General updates",
};
export const KINDS = { quote: "Quote request", chat: "Discovery chat", meeting: "Meeting request", general: "General enquiry" };
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class ApiError extends Error {
  constructor(status, message, fields = {}) { super(message); this.status = status; this.fields = fields; }
}

export function validate(data, enquiry = false, now = new Date()) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new ApiError(400, "Invalid form submission.");
  const fields = {};
  const text = (name, max, required = false, singleLine = true) => {
    const raw = data[name] ?? "";
    if (typeof raw !== "string") { fields[name] = ["Enter text in this field."]; return ""; }
    const value = raw.trim();
    if ((required && !value) || value.length > max || (singleLine && /[\r\n\x00-\x1f\x7f]/.test(value))) fields[name] = [`Enter ${required ? "a value with " : ""}up to ${max} characters${singleLine ? " on one line" : ""}.`];
    return value;
  };
  const cleaned = { name: text("name", 120, true), email: text("email", 254, true).toLowerCase() };
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(cleaned.email)) fields.email = ["Enter a valid email address."];
  if (data.consent !== true) fields.consent = ["Please give your consent before submitting."];
  if (data.interests !== undefined && (!Array.isArray(data.interests) || data.interests.length > 11 || data.interests.some(value => typeof value !== "string" || !Object.hasOwn(INTERESTS, value)))) fields.interests = ["Choose valid interests."];
  cleaned.interests = Array.isArray(data.interests) ? [...new Set(data.interests)] : [];
  if (enquiry) {
    cleaned.kind = text("kind", 12, true);
    if (!Object.hasOwn(KINDS, cleaned.kind)) fields.kind = ["Choose a request type."];
    cleaned.organisation = text("organisation", 180);
    cleaned.message = text("message", 5000, true, false);
    if (cleaned.message.length < 20) fields.message = ["Please include at least 20 characters about your project."];
    cleaned.timeline = text("timeline", 100);
    cleaned.engagement = text("engagement", 100);
    cleaned.preferred_date = text("preferred_date", 10);
    cleaned.preferred_time = text("preferred_time", 5);
    cleaned.timezone = text("timezone", 80) || "Africa/Accra";
    if (!IANAZone.isValidZone(cleaned.timezone)) fields.timezone = ["Choose a valid time zone."];
    const date = cleaned.preferred_date, time = cleaned.preferred_time;
    if (cleaned.kind === "meeting" || date || time) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fields.preferred_date = ["Choose a preferred meeting date."];
      if (!/^\d{2}:\d{2}$/.test(time)) fields.preferred_time = ["Choose a preferred meeting time."];
      const value = DateTime.fromISO(`${date}T${time}`, { zone: cleaned.timezone });
      if (!value.isValid || value.toFormat("yyyy-MM-dd'T'HH:mm") !== `${date}T${time}` || value.toMillis() <= now.getTime()) fields.preferred_date = ["Choose a valid time in the future."];
      cleaned.preferredAt = value.isValid ? value.toJSDate() : null;
    } else cleaned.preferredAt = null;
  }
  if (Object.keys(fields).length) throw new ApiError(400, "Please check the highlighted details.", fields);
  return cleaned;
}
