import express from "express";
import { ApiError } from "./validation.js";
import { createService } from "./service.js";

export function createApp(db, config, clock) {
  const app = express(), service = createService(db, config, clock);
  app.disable("x-powered-by");
  // Cloud Functions sits behind Google's proxy. Use the last proxy hop, never
  // the caller-supplied first address in X-Forwarded-For.
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    res.vary("Origin");
    const origin = req.get("Origin");
    const local = config.emulator && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");
    if (origin && !local && !config.origins.includes(origin)) return res.status(403).json({ error: "This website origin is not allowed." });
    if (origin) res.set("Access-Control-Allow-Origin", origin);
    if (req.method === "OPTIONS") {
      res.set({ "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Idempotency-Key", "Access-Control-Max-Age": "600" });
      return res.status(204).end();
    }
    if (req.method === "POST" && !origin) return res.status(403).json({ error: "A website origin is required." });
    if (req.method === "POST" && !req.is("application/json")) return res.status(415).json({ error: "Please submit the form as JSON." });
    // The Functions runtime may already have parsed the body before Express.
    if (req.rawBody?.length > 16384) return res.status(413).json({ error: "The submitted message is too long." });
    next();
  });
  app.use(express.json({ limit: "16kb", strict: true }));
  app.get("/api/health/", (req, res) => res.json({ status: "ok", service: "Nsoroma Biotech Firebase", database: "firestore", email_backend: config.emulator ? "emulator" : "smtp" }));
  app.post("/api/enquiries/", async (req, res) => res.status(202).json(await service.enquiry(req.body, req.get("Idempotency-Key"), req.ip)));
  app.post("/api/interests/", async (req, res) => res.status(202).json(await service.interest(req.body, req.ip)));
  for (const purpose of ["confirm", "unsubscribe"]) app.post(`/api/interests/${purpose}/`, async (req, res) => res.json(await service.registrationAction(req.body?.token, purpose)));
  app.use((req, res) => res.status(404).json({ error: "Endpoint not found." }));
  app.use((error, req, res, next) => {
    if (error instanceof ApiError) return res.status(error.status).json({ error: error.message, fields: error.fields });
    if (error.type === "entity.too.large") return res.status(413).json({ error: "The submitted message is too long." });
    if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ error: "Invalid JSON submission." });
    console.error("Firebase form request failed:", String(error.code || error.name || "UnknownError").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 50));
    res.status(503).json({ error: "Online submission is temporarily unavailable. Please try again or email justiceoheneamofa@gmail.com." });
  });
  return app;
}
