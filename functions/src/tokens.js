import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "./validation.js";

export const digest = value => createHash("sha256").update(value).digest("hex");
export function signToken(subscriber, purpose, secret, now = new Date()) {
  if (!secret) throw new Error("TOKEN_SECRET is required.");
  const payload = Buffer.from(JSON.stringify({ v: 1, id: subscriber.id, nonce: subscriber.nonce, purpose, exp: purpose === "confirm" ? now.getTime() + 7 * 86400000 : null })).toString("base64url");
  return `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
}

export function verifyToken(token, purpose, secret, now = new Date()) {
  const invalid = () => new ApiError(400, "This link is invalid or expired. Please register again or contact us for help.");
  if (!secret) throw new Error("TOKEN_SECRET is required.");
  if (typeof token !== "string" || token.length > 2000) throw invalid();
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) throw invalid();
  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw invalid();
  let value;
  try { value = JSON.parse(Buffer.from(payload, "base64url").toString()); } catch { throw invalid(); }
  if (value.v !== 1 || value.purpose !== purpose || !/^[a-f0-9]{64}$/.test(value.id) || typeof value.nonce !== "string" || (purpose === "confirm" && (!Number.isFinite(value.exp) || value.exp <= now.getTime()))) throw invalid();
  return value;
}
