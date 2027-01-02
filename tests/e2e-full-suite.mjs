import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prodDb = path.resolve(__dirname, "..", "database", "shuddho_bazar.db");
const tmpDb = path.join(os.tmpdir(), `shuddho-e2e-${Date.now()}.db`);
fs.copyFileSync(prodDb, tmpDb);
process.env.DATABASE_PATH = tmpDb;

const { app } = await import("../apps/api/src/server.js");
const { db } = await import("../apps/api/src/db/database.js");
const { hashPassword } = await import("../apps/api/src/utils/rbac.js");

const e2eAdminPassword = `e2e-${crypto.randomBytes(12).toString("hex")}`;
const { salt: e2eSalt, hash: e2eHash } = hashPassword(e2eAdminPassword);
db.prepare(
  "INSERT INTO admin_users (username, full_name, role, password_hash, password_salt, active) VALUES ('admin', 'সুপার অ্যাডমিন', 'admin', ?, ?, 1) ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash, password_salt=excluded.password_salt, active=1"
).run(e2eHash, e2eSalt);

const server = await new Promise((resolve) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
});

const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;
let uploadedTestFile = null;

const results = [];
async function check(name, fn) {
  const t0 = performance.now();
  await fn();
  const ms = Math.round(performance.now() - t0);
  results.push({ name, status: "PASS", ms });
}

try {
  let adminToken = "";

  await check("1. Health & Public Catalog", async () => {
    const h = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(h.status, "ok");
    assert.ok(h.products >= 27);
    const p = await fetch(`${baseUrl}/api/products`).then((r) => r.json());
    assert.ok(Array.isArray(p.products) && p.products.length >= 27);
  });

  await check("2. Admin Auth & Unauthorized Guard", async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/analytics`);
    assert.equal(unauth.status, 401);
    const bad = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "wrong" }),
    });
    assert.equal(bad.status, 401);
    const good = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: e2eAdminPassword }),
    }).then((r) => r.json());
    assert.equal(good.ok, true);
    assert.equal(good.user.role, "admin");
    assert.ok(good.token);
    adminToken = good.token;
  });

  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminToken}`,
  });

  await check("3. Categories CRUD & Icon/Active Toggle", async () => {
    const cat = await fetch(`${baseUrl}/api/admin/categories`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ slug: "e2e-cat", name: "টেস্ট ক্যাটাগরি", icon: "Flame", sort_order: 99 }),
    }).then((r) => r.json());
    assert.equal(cat.slug, "e2e-cat");

    const patched = await fetch(`${baseUrl}/api/admin/categories/e2e-cat`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ name: "আপডেট ক্যাটাগরি", active: false }),
    }).then((r) => r.json());
    assert.equal(patched.name, "আপডেট ক্যাটাগরি");
    assert.equal(patched.active, false);

    const del = await fetch(`${baseUrl}/api/admin/categories/e2e-cat`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    assert.equal(del.status, 200);
  });

  await check("4. Products CRUD, Variants & Quick Toggles", async () => {
    const created = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        name: "টেস্ট খাঁটি মধু",
        price: 700,
        regular_price: 800,
        category_slug: "honey",
        category_name: "প্রাকৃতিক মধু",
        origin: "সুন্দরবন",
        default_variant: "৫০০ গ্রাম",
        variants: [
          { label: "৫০০ গ্রাম", price: 700, regular_price: 800 },
          { label: "১ কেজি", price: 1300, regular_price: 1500 },
        ],
      }),
    }).then((r) => r.json());
    assert.ok(created.id > 0);
    assert.equal(created.variants.length, 2);

    const toggled = await fetch(`${baseUrl}/api/products/${created.id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ in_stock: false, is_bestseller: true }),
    }).then((r) => r.json());
    assert.equal(toggled.in_stock, false);
    assert.equal(toggled.is_bestseller, true);

    const updated = await fetch(`${baseUrl}/api/products/${created.id}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ name: "আপডেটেড মধু", price: 750, regular_price: 850, in_stock: true }),
    }).then((r) => r.json());
    assert.equal(updated.name, "আপডেটেড মধু");
    assert.equal(updated.price, 750);

    const del = await fetch(`${baseUrl}/api/products/${created.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    assert.equal(del.status, 200);
  });

  await check("5. Coupons CRUD & Active/Inactive Validation", async () => {
    const cp = await fetch(`${baseUrl}/api/admin/coupons`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ code: "E2E25", type: "percent", value: 25 }),
    }).then((r) => r.json());
    assert.equal(cp.code, "E2E25");

    const val1 = await fetch(`${baseUrl}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "E2E25" }),
    }).then((r) => r.json());
    assert.equal(val1.ok, true);

    await fetch(`${baseUrl}/api/admin/coupons/E2E25`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ active: false }),
    });

    const val2 = await fetch(`${baseUrl}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "E2E25" }),
    });
    assert.equal(val2.status, 404);

    await fetch(`${baseUrl}/api/admin/coupons/E2E25`, {
      method: "DELETE",
      headers: authHeaders(),
    });
  });

  await check("6. CMS Settings & Dynamic Delivery Fee in Order", async () => {
    await fetch(`${baseUrl}/api/admin/settings/delivery`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({
        value: {
          insideDhakaFee: 85,
          outsideDhakaFee: 150,
          freeShippingThreshold: 2000,
          bkashNumber: "01799-112233",
          nagadNumber: "01799-112233",
        },
      }),
    });

    const ord = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "৫০০ গ্রাম", quantity: 1 }],
        customer: {
          name: "ইটুই কাস্টমার",
          phone: "01711223344",
          address: "ধানমন্ডি, ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    }).then((r) => r.json());
    assert.equal(ord.order.shipping, 85);
    assert.equal(ord.order.total, 275 + 85);

    const patched = await fetch(`${baseUrl}/api/orders/${ord.id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ status: "পাঠানো হয়েছে", courier: "Pathao Courier", trackingCode: "PT-9988" }),
    }).then((r) => r.json());
    assert.equal(patched.status, "পাঠানো হয়েছে");
    assert.equal(patched.courier, "Pathao Courier");
    assert.equal(patched.trackingCode, "PT-9988");
  });

  await check("7. Public Review Submission & Admin Moderation", async () => {
    const revRes = await fetch(`${baseUrl}/api/products/1271/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ author: "ইটুই রিভিউয়ার", location: "সিলেট", rating: 5, comment: "খুবই ভালো" }),
    }).then((r) => r.json());
    assert.equal(revRes.ok, true);

    const allRevs = await fetch(`${baseUrl}/api/admin/reviews`, { headers: authHeaders() }).then((r) => r.json());
    const mine = allRevs.find((r) => r.author === "ইটুই রিভিউয়ার");
    assert.ok(mine);

    const del = await fetch(`${baseUrl}/api/products/1271/reviews/${mine.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    assert.equal(del.status, 200);
  });

  await check("8. Contact Inbox & Admin Read/Delete", async () => {
    const cRes = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "ইটুই ভিজিটর", phone: "01711223344", subject: "টেস্ট", message: "হ্যালো" }),
    }).then((r) => r.json());
    assert.equal(cRes.ok, true);

    const readRes = await fetch(`${baseUrl}/api/contact/${cRes.id}`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ is_read: true }),
    }).then((r) => r.json());
    assert.equal(readRes.is_read, true);

    const del = await fetch(`${baseUrl}/api/contact/${cRes.id}`, { method: "DELETE", headers: authHeaders() });
    assert.equal(del.status, 200);
  });

  await check("9. Media Upload, Analytics & Backup/Restore", async () => {
    // 1x1 transparent PNG base64
    const png1x1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const up = await fetch(`${baseUrl}/api/admin/upload`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ filename: "e2e-pixel.png", dataUrl: png1x1 }),
    }).then((r) => r.json());
    assert.equal(up.ok, true);
    uploadedTestFile = path.resolve(__dirname, "..", "apps", "web", "public", "uploads", up.filename);

    const analytics = await fetch(`${baseUrl}/api/admin/analytics`, { headers: authHeaders() }).then((r) => r.json());
    assert.ok(analytics.totalProducts >= 27);

    const backup = await fetch(`${baseUrl}/api/admin/backup`, { headers: authHeaders() }).then((r) => r.json());
    assert.ok(Array.isArray(backup.products) && backup.settings);

    const restore = await fetch(`${baseUrl}/api/admin/restore`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ categories: backup.categories, coupons: backup.coupons, settings: backup.settings }),
    }).then((r) => r.json());
    assert.equal(restore.ok, true);
  });

  await check("10. RBAC Roles, Staff CRUD & Change Password", async () => {
    const createdStaff = await fetch(`${baseUrl}/api/admin/staff`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        username: "e2e_cashier",
        fullName: "E2E Cashier",
        role: "cashier",
        password: "cashier123",
      }),
    }).then((r) => r.json());
    assert.equal(createdStaff.role, "cashier");

    const cashLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "e2e_cashier", password: "cashier123" }),
    }).then((r) => r.json());
    assert.equal(cashLogin.user.role, "cashier");

    const cashHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cashLogin.token}`,
    };
    assert.equal((await fetch(`${baseUrl}/api/orders`, { headers: cashHeaders })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/staff`, { headers: cashHeaders })).status, 403);

    const pwChanged = await fetch(`${baseUrl}/api/admin/change-password`, {
      method: "POST",
      headers: cashHeaders,
      body: JSON.stringify({ currentPassword: "cashier123", newPassword: "cashier456" }),
    });
    assert.equal(pwChanged.status, 200);

    const delStaff = await fetch(`${baseUrl}/api/admin/staff/${createdStaff.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    assert.equal(delStaff.status, 200);
  });

  console.log(JSON.stringify({ totalChecks: results.length, passed: results.length, results }, null, 2));
} finally {
  server.close();
  if (uploadedTestFile && fs.existsSync(uploadedTestFile)) {
    try { fs.unlinkSync(uploadedTestFile); } catch { /* ignore */ }
  }
  try { fs.unlinkSync(tmpDb); } catch { /* ignore */ }
  try { fs.unlinkSync(`${tmpDb}-wal`); } catch { /* ignore */ }
  try { fs.unlinkSync(`${tmpDb}-shm`); } catch { /* ignore */ }
}
