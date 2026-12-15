import { INTERESTS, KINDS } from "./validation.js";
import { signToken } from "./tokens.js";

const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const topics = list => list.map(value => INTERESTS[value]).join(", ") || "General updates";

export function email(config, recipient, subject, title, paragraphs, { details = [], button, footerLink, replyTo = "" } = {}) {
  const text = ["NSOROMA BIOTECH", "Scientific Intelligence. Digital Innovation.", "", title, "", ...paragraphs, "", ...details.map(([key, value]) => `${key}: ${value}`), "", button ? `${button[0]}: ${button[1]}` : "", `Contact: ${config.notifyEmail}`, config.siteUrl, footerLink ? `${footerLink[0]}: ${footerLink[1]}` : ""].filter(value => value !== undefined).join("\n\n");
  const link = ([label, href]) => `<a href="${escape(href)}" style="color:#2563eb">${escape(label)}</a>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title></head><body style="margin:0;background:#f1f5f9;color:#334155;font-family:Arial,sans-serif"><table role="presentation" width="100%"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="600" style="width:100%;max-width:600px;background:white;border-radius:16px;overflow:hidden" cellspacing="0"><tr><td style="padding:28px;background:#0b2d58;color:white"><strong style="font-size:24px">NSOROMA BIOTECH</strong><br>Scientific Intelligence. Digital Innovation.</td></tr><tr><td style="padding:28px;border-top:4px solid #22c55e"><h1 style="font-size:24px;color:#0b2d58">${escape(title)}</h1>${paragraphs.map(value => `<p style="line-height:1.7;white-space:pre-line">${escape(value)}</p>`).join("")}${details.length ? `<table role="presentation" width="100%" style="background:#f4f7fc">${details.map(([key, value]) => `<tr><td style="padding:10px;vertical-align:top"><strong>${escape(key)}</strong></td><td style="padding:10px;word-break:break-word">${escape(value)}</td></tr>`).join("")}</table>` : ""}${button ? `<p style="padding:14px 0">${link(button)}</p>` : ""}<p style="line-height:1.7">Reply to this email or contact ${link([config.notifyEmail, `mailto:${config.notifyEmail}`])}.</p></td></tr><tr><td style="padding:20px 28px;background:#f4f7fc;font-size:12px;line-height:1.8">Nsoroma Biotech · Accra, Ghana<br>${link(["Visit Nsoroma Biotech", config.siteUrl])}${footerLink ? `<br>${link(footerLink)}` : ""}</td></tr></table></td></tr></table></body></html>`;
  return { recipient, subject, text, html, replyTo };
}

export function enquiryEmails(record, config) {
  const details = [["Reference", record.reference], ["Request", KINDS[record.kind]], ["Name", record.name], ["Email", record.email], ["Organisation", record.organisation || "Not specified"], ["Interests", topics(record.interests)], ["Timeline", record.timeline || "Not specified"], ["Engagement", record.engagement || "Not specified"]];
  const receiptDetails = details.slice(0, 2);
  if (record.preferredAt) {
    const proposed = ["Preferred meeting", `${record.preferred_date} at ${record.preferred_time} (${record.timezone})`];
    details.push(proposed); receiptDetails.push(proposed);
  }
  const paragraphs = ["Thank you for getting in touch with Nsoroma Biotech. We have received your request and will review it before replying."];
  if (["meeting", "chat"].includes(record.kind)) paragraphs.push("We will confirm availability and send the meeting details separately. Your preferred time is awaiting confirmation.");
  if (record.kind === "quote") paragraphs.push("We may contact you for more detail before preparing a quote. No project work or charges begin with this enquiry.");
  return [
    { key: `enquiry:${record.id}:owner`, ...email(config, config.notifyEmail, `[Nsoroma] ${KINDS[record.kind]} · ${record.reference}`, "A new request is ready to review", [record.message], { details, replyTo: record.email }) },
    { key: `enquiry:${record.id}:receipt`, ...email(config, record.email, `We received your request · ${record.reference} | Nsoroma Biotech`, "Thank you for reaching out", paragraphs, { details: receiptDetails, button: ["Explore our work", `${config.siteUrl}/services.html`] }) },
  ];
}

export function welcomeEmails(subscriber, config, now) {
  const link = purpose => `${config.siteUrl}/signup.html#${purpose}=${encodeURIComponent(signToken(subscriber, purpose, config.tokenSecret, now))}`;
  const cycle = `interest:${subscriber.id}:${subscriber.nonce}`;
  return [
    { key: `${cycle}:welcome`, guard: { collection: "subscribers", id: subscriber.id, nonce: subscriber.nonce }, ...email(config, subscriber.email, "Welcome to Nsoroma Biotech", "Thank you for your interest in Nsoroma", ["You have registered your interest in our scientific technology, platforms or training.", "Please confirm your email so we know your registration came from you. This registration does not create a product account or book a training place."], { details: [["Your interests", topics(subscriber.interests)]], button: ["Confirm my email", link("confirm")], footerLink: ["Remove this registration", link("unsubscribe")] }) },
    { key: `${cycle}:owner`, ...email(config, config.notifyEmail, "[Nsoroma] New interest registration", "Someone would like to hear from Nsoroma", ["The email address has not yet been confirmed. Only confirmed registrations should receive future updates."], { details: [["Name", subscriber.name], ["Email", subscriber.email], ["Interests", topics(subscriber.interests)]], replyTo: subscriber.email }) },
  ];
}

export function meetingEmails(record, config, now) {
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: record.timezone }).format(record.scheduledAt.toDate());
  const details = [["Reference", record.reference], ["Meeting", `${when} (${record.timezone})`], ["Duration", `${record.durationMinutes} minutes`]];
  const guard = { collection: "enquiries", id: record.id, version: record.meetingVersion, status: record.meetingStatus };
  const cancelled = record.meetingStatus === "cancelled";
  const result = [ { key: `meeting:${record.id}:${record.meetingVersion}:notice`, guard,
    ...email(config, record.email, `${cancelled ? "Meeting cancelled" : "Meeting confirmed"} · ${record.reference} | Nsoroma Biotech`, cancelled ? "Your meeting has been cancelled" : "Your meeting is confirmed", [cancelled ? "Please reply if you would like to arrange another time." : "We look forward to speaking with you. Please reply if you need to change the time."], { details, button: !cancelled && record.meetingUrl ? ["Join the meeting", record.meetingUrl] : null }) } ];
  if (!cancelled) for (const hours of [24, 1]) {
    const sendAt = new Date(record.scheduledAt.toMillis() - hours * 3600000);
    if (sendAt <= now) continue;
    for (const [audience, recipient] of [["visitor", record.email], ["owner", config.notifyEmail]]) result.push({
      key: `meeting:${record.id}:${record.meetingVersion}:reminder:${hours}:${audience}`, guard, sendAt,
      ...email(config, recipient, `Meeting reminder · ${record.reference} | Nsoroma Biotech`, "Your Nsoroma meeting is coming up", [`This is a reminder for your confirmed meeting with ${audience === "owner" ? record.name : "Nsoroma Biotech"}.`], { details, button: record.meetingUrl ? ["Join the meeting", record.meetingUrl] : null }),
    });
  }
  return result;
}
