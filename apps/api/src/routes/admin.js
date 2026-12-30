import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { db, getAllSiteSettings } from "../db/database.js";
import { issueAdminToken, requireAuth, requirePermission } from "../middleware/adminAuth.js";
import {
  VALID_ROLES,
  getPermissionsForRole,
  hashPassword,
  isValidUsername,
  normalizeUsername,
  verifyPassword,
} from "../utils/rbac.js";

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, "..", "..", "..", "..", "apps", "web", "public", "uploads");
const hdImagesDir = path.resolve(__dirname, "..", "..", "..", "..", "apps", "web", "public", "images", "hd");

// Simple in-memory login rate limiter
const loginAttempts = new Map();

function formatStaffRow(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.post("/login", (req, res) => {
  const ip = req.ip || "local";
  const now = Date.now();
  if (loginAttempts.size > 500) {
    for (const [k, v] of loginAttempts) {
      if (now > v.resetAt) loginAttempts.delete(k);
    }
  }
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  if (entry.count >= 15) {
    return res.status(429).json({ error: "অনেকবার ভুল চেষ্টা করা হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।" });
  }

  const username = normalizeUsername(req.body?.username);
  const password = String(req.body?.password ?? "");
  if (!username || !password) {
    return res.status(400).json({ error: "ইউজারনেম এবং পাসওয়ার্ড উভয়ই লিখুন।" });
  }

  const user = db.prepare("SELECT * FROM admin_users WHERE username = ?").get(username);
  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    entry.count += 1;
    loginAttempts.set(ip, entry);
    return res.status(401).json({ error: "ভুল ইউজারনেম বা পাসওয়ার্ড।" });
  }

  if (user.active !== 1) {
    return res.status(403).json({ error: "আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।" });
  }

  loginAttempts.delete(ip);
  db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
  const { token, expiresAt } = issueAdminToken(user);

  res.json({
    ok: true,
    token,
    expiresAt,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      permissions: getPermissionsForRole(user.role),
    },
  });
});

router.get("/verify", requireAuth, (req, res) => {
  res.json({ ok: true, user: req.adminUser });
});

// Change own password (for all authenticated roles: admin, manager, moderator, cashier)
router.post("/change-password", requireAuth, (req, res) => {
  if (req.adminUser.isSystemKey) {
    return res.status(400).json({ error: "সিস্টেম কী দিয়ে পাসওয়ার্ড পরিবর্তন করা যাবে না। ইউজারনেম দিয়ে লগইন করুন।" });
  }
  const currentPassword = String(req.body?.currentPassword ?? "");
  const newPassword = String(req.body?.newPassword ?? "");

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "বর্তমান এবং নতুন পাসওয়ার্ড লিখুন।" });
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    return res.status(400).json({ error: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" });
  }

  const row = db
    .prepare("SELECT id, password_hash, password_salt FROM admin_users WHERE id = ?")
    .get(req.adminUser.id);
  if (!row || !verifyPassword(currentPassword, row.password_salt, row.password_hash)) {
    return res.status(401).json({ error: "বর্তমান পাসওয়ার্ড সঠিক নয়।" });
  }

  const { salt, hash } = hashPassword(newPassword);
  db.prepare(
    "UPDATE admin_users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(hash, salt, row.id);

  res.json({ ok: true, message: "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!" });
});

// Staff Management (admin only)
router.get("/staff", requirePermission("staff:manage"), (_req, res) => {
  const rows = db
    .prepare(
      "SELECT id, username, full_name, role, active, last_login_at, created_at, updated_at FROM admin_users ORDER BY id ASC"
    )
    .all();
  res.json(rows.map(formatStaffRow));
});

router.post("/staff", requirePermission("staff:manage"), (req, res) => {
  const b = req.body || {};
  const username = normalizeUsername(b.username);
  const fullName = String(b.fullName ?? b.full_name ?? "").trim();
  const role = String(b.role ?? "").trim();
  const password = String(b.password ?? "");
  const active = b.active === false ? 0 : 1;

  if (!isValidUsername(username)) {
    return res.status(400).json({ error: "ইউজারনেম ৩–৩২ অক্ষরের ইংরেজি অক্ষর, সংখ্যা বা _ . - হতে হবে।" });
  }
  if (!fullName || fullName.length > 80) {
    return res.status(400).json({ error: "সঠিক পূর্ণ নাম লিখুন (সর্বোচ্চ ৮০ অক্ষর)।" });
  }
  if (!VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: "সঠিক রোল নির্বাচন করুন (admin, manager, moderator, cashier)।" });
  }
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({ error: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" });
  }

  const existing = db.prepare("SELECT id FROM admin_users WHERE username = ?").get(username);
  if (existing) {
    return res.status(409).json({ error: "এই ইউজারনেমটি আগে থেকেই ব্যবহৃত হচ্ছে।" });
  }

  const { salt, hash } = hashPassword(password);
  const info = db
    .prepare(
      `INSERT INTO admin_users (username, full_name, role, password_hash, password_salt, active)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(username, fullName, role, hash, salt, active);

  const created = db
    .prepare(
      "SELECT id, username, full_name, role, active, last_login_at, created_at, updated_at FROM admin_users WHERE id = ?"
    )
    .get(Number(info.lastInsertRowid));
  res.status(201).json(formatStaffRow(created));
});

router.patch("/staff/:id", requirePermission("staff:manage"), (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: "Invalid staff ID" });
  }
  const existing = db.prepare("SELECT * FROM admin_users WHERE id = ?").get(targetId);
  if (!existing) {
    return res.status(404).json({ error: "স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।" });
  }

  const b = req.body || {};
  const nextFullName =
    b.fullName !== undefined || b.full_name !== undefined
      ? String(b.fullName ?? b.full_name ?? "").trim()
      : existing.full_name;
  const nextRole = b.role !== undefined ? String(b.role).trim() : existing.role;
  const nextActive = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;
  const nextPassword = b.password !== undefined ? String(b.password) : "";

  if (!nextFullName || nextFullName.length > 80) {
    return res.status(400).json({ error: "সঠিক পূর্ণ নাম লিখুন।" });
  }
  if (!VALID_ROLES.includes(nextRole)) {
    return res.status(400).json({ error: "অবৈধ রোল।" });
  }
  if (nextPassword && (nextPassword.length < 6 || nextPassword.length > 128)) {
    return res.status(400).json({ error: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" });
  }

  if (req.adminUser.id === targetId && nextActive === 0) {
    return res.status(400).json({ error: "নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।" });
  }

  if (existing.role === "admin" && existing.active === 1 && (nextRole !== "admin" || nextActive === 0)) {
    const activeAdmins = db
      .prepare("SELECT COUNT(*) AS c FROM admin_users WHERE role = 'admin' AND active = 1")
      .get().c;
    if (activeAdmins <= 1) {
      return res.status(409).json({ error: "সিস্টেমে অন্তত একজন সক্রিয় Admin থাকা আবশ্যক।" });
    }
  }

  if (nextPassword) {
    const { salt, hash } = hashPassword(nextPassword);
    db.prepare(
      `UPDATE admin_users
       SET full_name = ?, role = ?, active = ?, password_hash = ?, password_salt = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextFullName, nextRole, nextActive, hash, salt, targetId);
  } else {
    db.prepare(
      `UPDATE admin_users
       SET full_name = ?, role = ?, active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextFullName, nextRole, nextActive, targetId);
  }

  const updated = db
    .prepare(
      "SELECT id, username, full_name, role, active, last_login_at, created_at, updated_at FROM admin_users WHERE id = ?"
    )
    .get(targetId);
  res.json(formatStaffRow(updated));
});

router.delete("/staff/:id", requirePermission("staff:manage"), (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    return res.status(400).json({ error: "Invalid staff ID" });
  }
  if (req.adminUser.id === targetId) {
    return res.status(400).json({ error: "নিজের অ্যাকাউন্ট রিমুভ করা যাবে না।" });
  }
  const existing = db.prepare("SELECT * FROM admin_users WHERE id = ?").get(targetId);
  if (!existing) {
    return res.status(404).json({ error: "স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।" });
  }

  if (existing.role === "admin" && existing.active === 1) {
    const activeAdmins = db
      .prepare("SELECT COUNT(*) AS c FROM admin_users WHERE role = 'admin' AND active = 1")
      .get().c;
    if (activeAdmins <= 1) {
      return res.status(409).json({ error: "সর্বশেষ সক্রিয় Admin অ্যাকাউন্ট রিমুভ করা যাবে না।" });
    }
  }

  db.prepare("DELETE FROM admin_users WHERE id = ?").run(targetId);
  res.json({ ok: true, id: targetId });
});

// Analytics Dashboard
router.get("/analytics", requirePermission("analytics:read"), (_req, res) => {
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

// Categories (GET public, mutations admin/manager)
router.get("/categories", (_req, res) => {
  const rows = db.prepare("SELECT * FROM categories ORDER BY sort_order ASC, name ASC").all();
  res.json(rows.map((r) => ({ ...r, active: Boolean(r.active) })));
});

router.post("/categories", requirePermission("categories:write"), (req, res) => {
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

  const created = db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug);
  res.status(201).json({ ...created, active: Boolean(created.active) });
});

router.patch("/categories/:slug", requirePermission("categories:write"), (req, res) => {
  const { slug } = req.params;
  const existing = db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug);
  if (!existing) return res.status(404).json({ error: "Category not found" });

  const b = req.body || {};
  const name = String(b.name ?? existing.name).trim();
  if (!name) return res.status(400).json({ error: "ক্যাটাগরির নাম খালি রাখা যাবে না।" });
  const icon = String(b.icon ?? existing.icon).trim() || "Leaf";
  const sortOrder = b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order;
  const active = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;

  db.prepare("UPDATE categories SET name = ?, icon = ?, sort_order = ?, active = ? WHERE slug = ?")
    .run(name, icon, sortOrder, active, slug);
  res.json({ ...db.prepare("SELECT * FROM categories WHERE slug = ?").get(slug), active: Boolean(active) });
});

router.delete("/categories/:slug", requirePermission("categories:write"), (req, res) => {
  const { slug } = req.params;
  db.prepare("DELETE FROM categories WHERE slug = ?").run(slug);
  res.json({ ok: true, slug });
});

// Coupons CRUD
router.get("/coupons", requirePermission("coupons:read"), (_req, res) => {
  const rows = db.prepare("SELECT * FROM coupons ORDER BY code ASC").all();
  res.json(rows.map((r) => ({ ...r, active: Boolean(r.active) })));
});

router.post("/coupons", requirePermission("coupons:write"), (req, res) => {
  const b = req.body || {};
  const code = String(b.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const type = b.type === "free_shipping" ? "free_shipping" : "percent";
  const value = type === "free_shipping" ? 0 : Math.min(100, Math.max(0, Math.round(Number(b.value) || 0)));

  if (!code) return res.status(400).json({ error: "সঠিক কুপন কোড লিখুন (যেমন: EID15)।" });
  if (type === "percent" && value <= 0) return res.status(400).json({ error: "ছাড়ের শতাংশ ১ থেকে ১০০-এর মধ্যে দিন।" });

  db.prepare(`
    INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)
    ON CONFLICT(code) DO UPDATE SET type = excluded.type, value = excluded.value, active = 1
  `).run(code, type, value);

  const row = db.prepare("SELECT * FROM coupons WHERE code = ?").get(code);
  res.status(201).json({ ...row, active: Boolean(row.active) });
});

router.patch("/coupons/:code", requirePermission("coupons:write"), (req, res) => {
  const code = String(req.params.code || "").toUpperCase();
  const existing = db.prepare("SELECT * FROM coupons WHERE code = ?").get(code);
  if (!existing) return res.status(404).json({ error: "Coupon not found" });

  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
  db.prepare("UPDATE coupons SET active = ? WHERE code = ?").run(active, code);
  res.json({ ...existing, active: Boolean(active) });
});

router.delete("/coupons/:code", requirePermission("coupons:write"), (req, res) => {
  const code = String(req.params.code || "").toUpperCase();
  db.prepare("DELETE FROM coupons WHERE code = ?").run(code);
  res.json({ ok: true, code });
});

// Site Settings (CMS)
router.get("/settings", (_req, res) => {
  res.json(getAllSiteSettings());
});

router.put("/settings/:key", requirePermission("settings:write"), (req, res) => {
  const { key } = req.params;
  const allowedKeys = new Set(["brand", "hero", "trustBadges", "promo", "delivery", "about"]);
  if (!allowedKeys.has(key)) {
    return res.status(400).json({ error: "Invalid settings key" });
  }
  let value = req.body?.value ?? req.body;
  if (!value || typeof value !== "object") {
    return res.status(400).json({ error: "Settings payload must be an object or array" });
  }
  if (key === "delivery" && !Array.isArray(value)) {
    value = {
      ...value,
      insideDhakaFee: Math.max(0, Math.round(Number(value.insideDhakaFee ?? 60) || 0)),
      outsideDhakaFee: Math.max(0, Math.round(Number(value.outsideDhakaFee ?? 120) || 0)),
      freeShippingThreshold: Math.max(0, Math.round(Number(value.freeShippingThreshold ?? 1500) || 0)),
    };
  }
  db.prepare(`
    INSERT INTO site_settings (key, value_json, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `).run(key, JSON.stringify(value));

  res.json({ ok: true, settings: getAllSiteSettings() });
});

// Reviews list across all products
router.get("/reviews", requirePermission("reviews:read"), (_req, res) => {
  const rows = db.prepare(`
    SELECT r.id, r.product_id AS productId, p.name AS productName, r.author, r.location, r.review_date AS date, r.comment, r.rating, r.verified
    FROM reviews r
    JOIN products p ON p.id = r.product_id
    ORDER BY r.id DESC
  `).all();
  res.json(rows.map((r) => ({ ...r, verified: Boolean(r.verified) })));
});

// Media upload & gallery
router.get("/media", requirePermission("media:read"), (_req, res) => {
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

router.post("/upload", requirePermission("media:write"), (req, res) => {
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

// Full JSON backup export (admin only)
router.get("/backup", requirePermission("backup:read"), (_req, res) => {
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

// Restore categories, coupons, and settings from JSON backup (admin only)
router.post("/restore", requirePermission("backup:write"), (req, res) => {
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

// Reset all orders & order items while preserving products, categories, coupons, CMS, and staff (Super Admin only)
router.post("/reset-orders", requirePermission("backup:write"), (req, res) => {
  if (req.adminUser.isSystemKey) {
    return res.status(400).json({ error: "সিস্টেম কী দিয়ে অর্ডার রিসেট করা যাবে না। সুপার অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।" });
  }
  const confirmText = String(req.body?.confirmText ?? "").trim();
  const password = String(req.body?.password ?? "");

  if (confirmText !== "RESET") {
    return res.status(400).json({ error: "রিসেট নিশ্চিত করতে ঠিক RESET লিখুন।" });
  }
  if (!password) {
    return res.status(400).json({ error: "আপনার বর্তমান সুপার অ্যাডমিন পাসওয়ার্ড লিখুন।" });
  }

  const row = db
    .prepare("SELECT id, active, password_hash, password_salt FROM admin_users WHERE id = ?")
    .get(req.adminUser.id);
  if (!row || !row.active || !verifyPassword(password, row.password_salt, row.password_hash)) {
    return res.status(401).json({ error: "বর্তমান অ্যাডমিন পাসওয়ার্ড সঠিক নয়।" });
  }

  try {
    db.exec("BEGIN IMMEDIATE");
    db.prepare("DELETE FROM order_items").run();
    const deletedOrders = Number(db.prepare("DELETE FROM orders").run()?.changes ?? 0);
    db.exec("COMMIT");
    res.json({
      ok: true,
      deletedOrders,
      message: `মোট ${deletedOrders}টি অর্ডার ও বিক্রির হিসাব রিসেট হয়েছে।`,
    });
  } catch (err) {
    try { db.exec("ROLLBACK"); } catch { /* ignore */ }
    res.status(500).json({ error: err.message || "অর্ডার রিসেট ব্যর্থ হয়েছে।" });
  }
});

export default router;
