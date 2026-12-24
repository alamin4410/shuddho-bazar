import { Router } from "express";
import { db } from "../db/database.js";

const router = Router();

router.post("/", (req, res) => {
  const { name, phone, email, subject, message } = req.body || {};
  if (!name || !phone || !message) {
    return res.status(400).json({ error: "Name, phone, and message are required" });
  }
  const info = db.prepare(
    "INSERT INTO contact_messages (name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?)"
  ).run(name, phone, email || "", subject || "সাধারণ জিজ্ঞাসা", message);

  res.status(201).json({ ok: true, id: info.lastInsertRowid });
});

export default router;
