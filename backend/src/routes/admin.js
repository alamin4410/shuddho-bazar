import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { db, getAllSiteSettings } from "../db/database.js";
import { getAdminPassword, issueAdminToken, requireAdmin } from "../middleware/adminAuth.js";

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, "..", "..", "..", "frontend", "public", "uploads");
const hdImagesDir = path.resolve(__dirname, "..", "..", "..", "frontend", "public", "images", "hd");

// Simple in-memory login rate limiter
const loginAttempts = new Map();

router.post("/login", (req, res) => {
  const ip = req.ip || "local";
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  if (entry.count >= 15) {
    return res.status(429).json({ error: "অনেকবার ভুল চেষ্টা করা হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।" });
  }

  const password = String(req.body?.password ?? "").trim();
  if (!password || password !== getAdminPassword()) {
    entry.count += 1;
    loginAttempts.set(ip, entry);
    return res.status(401).json({ error: "ভুল অ্যাডমিন পাসওয়ার্ড।" });
  }

  loginAttempts.delete(ip);
  const { token, expiresAt } = issueAdminToken();
  res.json({ ok: true, token, expiresAt });
});

router.get("/verify", requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

// Analytics Dashboard
router.get("/analytics", requireAdmin, (_req, res) => {
  const orderStats = db.prepare(`
    SELECT
      COUNT(*) AS totalOrders,
      COALESCE(SUM(CASE WHEN status != 'বাতিল' THEN total ELSE 0 END), 0) AS totalRevenue,
      COALESCE(SUM(CASE WHEN status = 'প্রক্রিয়াধীন' THEN 1 ELSE 0 END), 0) AS pendingOrders,
      COALESCE(SUM(CASE WHEN status = 'পাঠানো হয়েছে' THEN 1 ELSE 0 END), 0) AS shippedOrders,
      COALESCE(SUM(CASE WHEN status = 'ডেলিভারি সম্পন্ন' THEN 1 ELSE 0 END), 0) AS deliveredOrders,
      COALESCE(SUM(CASE WHEN status = 'বাতিল' THEN 1 ELSE 0 END), 0) AS cancelledOrders
    FROM orders
  `).get();

  const productStats = db.prepare(`
    SELECT
      COUNT(*) AS totalProducts,
      COALESCE(SUM(CASE WHEN in_stock = 0 THEN 1 ELSE 0 END), 0) AS outOfStockCount,
      COALESCE(SUM(CASE WHEN on_sale = 1 THEN 1 ELSE 0 END), 0) AS onSaleCount
    FROM products
  `).get();

  const unreadMessages = db.prepare("SELECT COUNT(*) AS c FROM contact_messages WHERE is_read = 0").get().c;
  const activeCoupons = db.prepare("SELECT COUNT(*) AS c FROM coupons WHERE active = 1").get().c;

  const topProducts = db.prepare(`
    SELECT oi.product_id AS productId, oi.name, SUM(oi.quantity) AS unitsSold, SUM(oi.quantity * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.status != 'বাতিল'
    GROUP BY oi.product_id, oi.name
    ORDER BY unitsSold DESC
    LIMIT 5
  `).all();

  const categoryBreakdown = db.prepare(`
    SELECT category_name AS name, category_slug AS slug, COUNT(*) AS count
    FROM products
    GROUP BY category_slug, category_name
    ORDER BY count DESC
  `).all();

  res.json({
    ...orderStats,
    ...productStats,
    unreadMessages,
    activeCoupons,
    topProducts,
    categoryBreakdown,
  });
});

// Categories (GET public, mutations admin)
router.get("/categories", (_req, res) => {
  const rows = db.prepare("SELECT * FROM categories ORDER BY sort_order ASC, name ASC").all();
  res.json(rows.map((r) => ({ ...r, active: Boolean(r.active) })));
});

router.post("/categories", requireAdmin, (req, res) => {
  const b = req.body || {};
  const slug = String(b.slug ?? "").trim().toLowerCase().replace(/[^a-z0-9-_]/g, "");
  const name = String(b.name ?? "").trim();
  const icon = String(b.icon ?? "Leaf").trim() || "Leaf";
  const sortOrder = Number(b.sort_order) || 10;

  if (!slug || !name) {
    return res.status(400).json({ error: "ক্যাটাগরির স্লাগ (ইংরেজি) ও নাম (বাংলা) আবশ্যক।" });
  }

  db.prepare(`
    INSERT INTO categories (slug, name, icon, sort_order, active)
    VALUES (?, ?, ?, ?, 1)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, icon = excluded.icon, sort_order = excluded.sort_order
  `).run(slug, name, icon, sortOrder);

  res.status(201).json(db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug));
});

router.patch("/categories/:slug", requireAdmin, (req, res) => {
  const { slug } = req.params;
  const existing = db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug);
  if (!existing) return res.status(404).json({ error: "Category not found" });

  const b = req.body || {};
  const name = String(b.name ?? existing.name).trim();
  const icon = String(b.icon ?? existing.icon).trim();
  const sortOrder = b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order;
  const active = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;

  db.prepare("UPDATE categories SET name = ?, icon = ?, sort_order = ?, active = ? WHERE slug = ?")
    .run(name, icon, sortOrder, active, slug);
  res.json({ ...db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug), active: Boolean(active) });
});

router.delete("/categories/:slug", requireAdmin, (req, res) => {
  const { slug } = req.params;
  db.prepare("DELETE FROM categories WHERE slug = ?").run(slug);
  res.json({ ok: true, slug });
});

// Coupons CRUD
router.get("/coupons", requireAdmin, (_req, res) => {
  const rows = db.prepare("SELECT * FROM coupons ORDER BY code ASC").all();
  res.json(rows.map((r) => ({ ...r, active: Boolean(r.active) })));
});

router.post("/coupons", requireAdmin, (req, res) => {
  const b = req.body || {};
  const code = String(b.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const type = b.type === "free_shipping" ? "free_shipping" : "percent";
  const value = type === "free_shipping" ? 0 : Math.min(100, Math.max(1, Math.round(Number(b.value) || 0)));

  if (!code) return res.status(400).json({ error: "সঠিক কুপন কোড লিখুন (যেমন: EID15)।" });
  if (type === "percent" && value <= 0) return res.status(400).json({ error: "ছাড়ের শতাংশ ১ থেকে ১০০-এর মধ্যে দিন।" });

  db.prepare(`
    INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)
    ON CONFLICT(code) DO UPDATE SET type = excluded.type, value = excluded.value, active = 1
  `).run(code, type, value);

  const row = db.prepare("SELECT * FROM coupons WHERE code = ?").get(code);
  res.status(201).json({ ...row, active: Boolean(row.active) });
});

router.patch("/coupons/:code", requireAdmin, (req, res) => {
  const code = String(req.params.code || "").toUpperCase();
  const existing = db.prepare("SELECT * FROM coupons WHERE code = ?").get(code);
  if (!existing) return res.status(404).json({ error: "Coupon not found" });

  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
  db.prepare("UPDATE coupons SET active = ? WHERE code = ?").run(active, code);
  res.json({ ...existing, active: Boolean(active) });
});

router.delete("/coupons/:code", requireAdmin, (req, res) => {
  const code = String(req.params.code || "").toUpperCase();
  db.prepare("DELETE FROM coupons WHERE code = ?").run(code);
  res.json({ ok: true, code });
});

// Site Settings (CMS)
router.get("/settings", (_req, res) => {
  res.json(getAllSiteSettings());
});

router.put("/settings/:key", requireAdmin, (req, res) => {
  const { key } = req.params;
  const allowedKeys = new Set(["brand", "hero", "trustBadges", "promo", "delivery", "about"]);
  if (!allowedKeys.has(key)) {
    return res.status(400).json({ error: "Invalid settings key" });
  }
  const value = req.body?.value ?? req.body;
  if (!value || typeof value !== "object") {
    return res.status(400).json({ error: "Settings payload must be an object or array" });
  }
  db.prepare(`
    INSERT INTO site_settings (key, value_json, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `).run(key, JSON.stringify(value));

  res.json({ ok: true, settings: getAllSiteSettings() });
});

// Reviews list across all products
router.get("/reviews", requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT r.id, r.product_id AS productId, p.name AS productName, r.author, r.location, r.review_date AS date, r.comment, r.rating, r.verified
    FROM reviews r
    JOIN products p ON p.id = r.product_id
    ORDER BY r.id DESC
  `).all();
  res.json(rows.map((r) => ({ ...r, verified: Boolean(r.verified) })));
});

// Media upload & gallery
router.get("/media", requireAdmin, (_req, res) => {
  const uploaded = db.prepare("SELECT * FROM media_assets ORDER BY id DESC").all();
  let hdFiles = [];
  if (fs.existsSync(hdImagesDir)) {
    hdFiles = fs
      .readdirSync(hdImagesDir)
      .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
      .map((f) => ({ id: f, filename: f, url: `/images/hd/${f}`, source: "builtin" }));
  }
  res.json({
    uploaded: uploaded.map((u) => ({ ...u, source: "uploaded" })),
    builtin: hdFiles,
  });
});

router.post("/upload", requireAdmin, (req, res) => {
  const { filename, dataUrl } = req.body || {};
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    return res.status(400).json({ error: "বৈধ ছবি (PNG/JPG/WEBP) নির্বাচন করুন।" });
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return res.status(400).json({ error: "সমর্থিত ফরম্যাট: PNG, JPG, WEBP" });
  }
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 4 * 1024 * 1024) {
    return res.status(400).json({ error: "ছবির সাইজ সর্বোচ্চ ৪ মেগাবাইট হতে পারবে।" });
  }

  fs.mkdirSync(uploadsDir, { recursive: true });
  const baseName = String(filename || "upload")
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .slice(0, 40) || "img";
  const finalName = `${baseName}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, finalName), buf);
  const url = `/uploads/${finalName}`;

  db.prepare("INSERT INTO media_assets (filename, url, size) VALUES (?, ?, ?)").run(finalName, url, buf.length);
  res.status(201).json({ ok: true, filename: finalName, url, size: buf.length });
});

// Full JSON backup export
router.get("/backup", requireAdmin, (_req, res) => {
  const products = db.prepare("SELECT * FROM products ORDER BY id DESC").all();
  const categories = db.prepare("SELECT * FROM categories ORDER BY sort_order ASC").all();
  const coupons = db.prepare("SELECT * FROM coupons ORDER BY code ASC").all();
  const orders = db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
  const settings = getAllSiteSettings();

  res.json({
    exportedAt: new Date().toISOString(),
    brand: "শুদ্ধ বাজার",
    products,
    categories,
    coupons,
    orders,
    settings,
  });
});

// Restore categories, coupons, and settings from JSON backup
router.post("/restore", requireAdmin, (req, res) => {
  const b = req.body || {};
  try {
    db.exec("BEGIN IMMEDIATE");
    if (Array.isArray(b.categories)) {
      const insCat = db.prepare(
        "INSERT INTO categories (slug, name, icon, sort_order, active) VALUES (?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET name=excluded.name, icon=excluded.icon, sort_order=excluded.sort_order, active=excluded.active"
      );
      for (const c of b.categories) {
        if (c?.slug && c?.name) {
          insCat.run(String(c.slug), String(c.name), String(c.icon || "Leaf"), Number(c.sort_order || 1), c.active ? 1 : 0);
        }
      }
    }
    if (Array.isArray(b.coupons)) {
      const insCp = db.prepare(
        "INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET type=excluded.type, value=excluded.value, active=excluded.active"
      );
      for (const cp of b.coupons) {
        if (cp?.code) {
          insCp.run(String(cp.code).toUpperCase(), cp.type === "free_shipping" ? "free_shipping" : "percent", Number(cp.value || 0), cp.active ? 1 : 0);
        }
      }
    }
    if (b.settings && typeof b.settings === "object") {
      const insSet = db.prepare(
        "INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=datetime('now')"
      );
      for (const key of ["brand", "hero", "trustBadges", "promo", "delivery", "about"]) {
        if (b.settings[key] !== undefined) {
          insSet.run(key, JSON.stringify(b.settings[key]));
        }
      }
    }
    db.exec("COMMIT");
    res.json({ ok: true, settings: getAllSiteSettings() });
  } catch (err) {
    try { db.exec("ROLLBACK"); } catch { /* ignore */ }
    res.status(400).json({ error: err.message || "রিস্টোর ব্যর্থ হয়েছে" });
  }
});

export default router;
