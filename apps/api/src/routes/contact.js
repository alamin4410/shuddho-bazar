import { Router } from "express";
import { db } from "../db/database.js";
import { requirePermission } from "../middleware/adminAuth.js";
import { isValidBdPhone, isValidEmail, normalizeBdPhone } from "../utils/validation.js";

const router = Router();

router.get("/", requirePermission("inbox:read"), (_req, res) => {
  const rows = db.prepare("SELECT * FROM contact_messages ORDER BY id DESC").all();
  res.json(rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) })));
});

router.patch("/:id", requirePermission("inbox:write"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid message ID" });
  const isRead = req.body?.is_read ? 1 : 0;
  const info = db.prepare("UPDATE contact_messages SET is_read = ? WHERE id = ?").run(isRead, id);
  if (info.changes === 0) return res.status(404).json({ error: "Message not found" });
  res.json({ ok: true, id, is_read: Boolean(isRead) });
});

router.delete("/:id", requirePermission("inbox:write"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid message ID" });
  const info = db.prepare("DELETE FROM contact_messages WHERE id = ?").run(id);
  if (info.changes === 0) return res.status(404).json({ error: "Message not found" });
  res.json({ ok: true, id });
});

router.post("/", (req, res) => {
  const body = req.body || {};
  const name = String(body.name ?? "").trim();
  const phone = normalizeBdPhone(body.phone ?? "");
  const email = String(body.email ?? "").trim();
  const subject = String(body.subject ?? "সাধারণ জিজ্ঞাসা").trim() || "সাধারণ জিজ্ঞাসা";
  const message = String(body.message ?? "").trim();

  if (!name || name.length > 120) {
    return res.status(400).json({ error: "অনুগ্রহ করে আপনার নাম লিখুন (সর্বোচ্চ ১২০ অক্ষর)।" });
  }
  if (!isValidBdPhone(phone)) {
    return res.status(400).json({ error: "অনুগ্রহ করে সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন (01XXXXXXXXX)।" });
  }
  if (email && !isValidEmail(email)) {
    return res.status(400).json({ error: "অনুগ্রহ করে সঠিক ইমেইল ঠিকানা লিখুন।" });
  }
  if (subject.length > 200) {
    return res.status(400).json({ error: "বিষয় সর্বোচ্চ ২০০ অক্ষরের মধ্যে হতে হবে।" });
  }
  if (!message || message.length > 2000) {
    return res.status(400).json({ error: "অনুগ্রহ করে বার্তা লিখুন (সর্বোচ্চ ২০০০ অক্ষর)।" });
  }

  const info = db
    .prepare("INSERT INTO contact_messages (name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?)")
    .run(name, phone, email, subject, message);

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

export default router;
