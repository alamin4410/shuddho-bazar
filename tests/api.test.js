import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shuddho-bazar-test-"));
const testDbPath = path.join(tmpDir, "test_shuddho.db");

process.env.DATABASE_PATH = testDbPath;
process.env.ADMIN_API_KEY = "test-admin-secret";
process.env.CORS_ORIGIN = "http://localhost:5173";

const { db } = await import("../apps/api/src/db/database.js");
const { app } = await import("../apps/api/src/server.js");

let server;
let baseUrl;

before(async () => {
  // Seed products, variants, coupons, and ORD-1042 into temp DB
  const productsTsPath = path.resolve(__dirname, "..", "apps", "web", "src", "data", "products.ts");
  const rawTs = fs.readFileSync(productsTsPath, "utf8");
  const marker = "export const PRODUCTS: Product[] = ";
  const products = JSON.parse(rawTs.slice(rawTs.indexOf(marker) + marker.length).trim().replace(/;\s*$/, ""));

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, name, slug, price, regular_price, on_sale, discount_percent,
      category_slug, category_name, thumbnail, rating, review_count,
      in_stock, origin, default_variant, short_description, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertVariant = db.prepare(`
    INSERT INTO product_variants (product_id, label, price, regular_price)
    VALUES (?, ?, ?, ?)
  `);

  for (const p of products) {
    insertProduct.run(
      p.id,
      p.name,
      p.slug,
      p.price,
      p.regular_price,
      p.on_sale ? 1 : 0,
      p.discount_percent || 0,
      p.category_slugs[0] || "ghee",
      p.categories[0] || "পণ্য",
      p.thumbnail,
      p.rating || 4.8,
      p.review_count || 12,
      p.in_stock ? 1 : 0,
      p.origin || "বাংলাদেশ",
      p.default_variant || "৫০০ গ্রাম",
      p.short_description || "",
      p.description || ""
    );
    for (const v of p.variants || []) {
      insertVariant.run(p.id, v.label, v.price, v.regular_price);
    }
  }

  // Insert an out-of-stock test product for negative testing
  insertProduct.run(
    9999,
    "স্টক শেষ পরীক্ষামূলক পণ্য",
    "out-of-stock-test",
    300,
    300,
    0,
    0,
    "ghee",
    "খাঁটি ঘি",
    "/images/hd/shuddho-ghee.jpg",
    4.5,
    1,
    0,
    "পাবনা",
    "৫০০ গ্রাম",
    "",
    ""
  );
  insertVariant.run(9999, "৫০০ গ্রাম", 300, 300);

  db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)").run("SHUDDHO10", "percent", 10);
  db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)").run("FREEDEL", "free_shipping", 0);

  db.prepare(`
    INSERT INTO orders (
      id, order_date, status, subtotal, discount, shipping, total, coupon,
      customer_name, customer_phone, customer_email, customer_address,
      delivery_area, payment_method, courier, tracking_code, estimated_delivery, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "ORD-1042",
    "১৮ ডিসেম্বর, ২০২৬",
    "ডেলিভারি সম্পন্ন",
    1560,
    156,
    60,
    1464,
    "SHUDDHO10",
    "রাশেদুল করিম",
    "01711223344",
    "rashed@example.com",
    "বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫",
    "dhaka",
    "bkash",
    "Steadfast Express",
    "SF-BD-894210",
    "ডেলিভারি সম্পন্ন",
    ""
  );
  db.prepare(
    "INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run("ORD-1042", 1058, "পাবনা ডেইরি বিশুদ্ধ ঘি", "৫০০ গ্রাম", 1, 560, "/images/hd/shuddho-ghee.jpg");

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("SQLite Integrity & Backend API", () => {
  it("enforces PRAGMA foreign_keys = ON and migrates legacy orders columns idempotently", async () => {
    const fk = db.prepare("PRAGMA foreign_keys").get();
    assert.equal(fk.foreign_keys, 1);

    assert.throws(() => {
      db.prepare(
        "INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?)"
      ).run("ORD-MISSING", 1058, "Test", "৫০০ গ্রাম", 1, 100);
    });

    // Verify migrated columns exist on orders table
    const cols = new Set(db.prepare("PRAGMA table_info(orders)").all().map((c) => c.name));
    for (const col of [
      "division",
      "district",
      "upazila",
      "union_name",
      "payment_number",
      "payment_trx_id",
      "courier",
      "tracking_code",
      "estimated_delivery",
      "timeline",
    ]) {
      assert.ok(cols.has(col), `Expected column ${col} on orders`);
    }
  });

  it("returns health and products", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, "ok");
    assert.ok(data.products >= 27);
  });

  it("ignores tampered client prices/totals and applies post-discount net shipping", async () => {
    // Product 1271 variant "১ কেজি" is 500 BDT; qty 3 -> subtotal 1500
    // With SHUDDHO10 (10%), discount = 150, net = 1350 (< 1500) -> Dhaka shipping = 60, total = 1410
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: "ORD-TAMPERED",
        subtotal: 1,
        discount: 999,
        shipping: 0,
        total: 1,
        coupon: "SHUDDHO10",
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 3, unitPrice: 1 }],
        customer: {
          name: "টেস্ট ক্রেতা",
          phone: "০১৭১২৩৪৫৬৭৮",
          address: "বাড়ি ১০, ধানমন্ডি, ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.id, "ORD-1043");
    assert.equal(body.order.subtotal, 1500);
    assert.equal(body.order.discount, 150);
    assert.equal(body.order.shipping, 60);
    assert.equal(body.order.total, 1410);
    assert.equal(body.order.customer.phone, "01712345678");
  });

  it("generates sequential ORD-xxxx IDs and grants free shipping when net >= 1500 or FREEDEL", async () => {
    const res = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        coupon: "FREEDEL",
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: {
          name: "ফ্রি ডেলিভারি ক্রেতা",
          phone: "01812345678",
          address: "চট্টগ্রাম",
          area: "outside",
          paymentMethod: "bkash",
          paymentNumber: "01812345678",
          paymentTrxId: "TRX12345",
        },
      }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.id, "ORD-1044");
    assert.equal(body.order.subtotal, 500);
    assert.equal(body.order.discount, 0);
    assert.equal(body.order.shipping, 0);
    assert.equal(body.order.total, 500);
    assert.equal(body.order.customer.paymentTrxId, "TRX12345");
  });

  it("rejects negative/invalid quantities, out-of-stock products, and rolls back transaction atomically", async () => {
    const beforeCount = db.prepare("SELECT COUNT(*) AS c FROM orders").get().c;

    const negRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: -2 }],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(negRes.status, 400);

    // First item valid, second item out of stock -> transaction must roll back completely
    const oosRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [
          { productId: 1271, variantLabel: "১ কেজি", quantity: 1 },
          { productId: 9999, variantLabel: "৫০০ গ্রাম", quantity: 1 },
        ],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(oosRes.status, 400);

    const afterCount = db.prepare("SELECT COUNT(*) AS c FROM orders").get().c;
    assert.equal(afterCount, beforeCount);
  });

  it("protects PII on GET /api/orders and GET /api/orders/:id", async () => {
    const unauthList = await fetch(`${baseUrl}/api/orders`);
    assert.equal(unauthList.status, 401);

    const adminList = await fetch(`${baseUrl}/api/orders`, {
      headers: { "X-Admin-Key": "test-admin-secret" },
    });
    assert.equal(adminList.status, 200);
    const ordersList = await adminList.json();
    assert.ok(ordersList.length >= 3);

    const noPhone = await fetch(`${baseUrl}/api/orders/ORD-1042`);
    assert.equal(noPhone.status, 401);

    const wrongPhone = await fetch(`${baseUrl}/api/orders/ORD-1042?phone=01999999999`);
    assert.equal(wrongPhone.status, 403);

    const rightPhone = await fetch(`${baseUrl}/api/orders/ORD-1042?phone=01711223344`);
    assert.equal(rightPhone.status, 200);
    const orderData = await rightPhone.json();
    assert.equal(orderData.id, "ORD-1042");
    assert.equal(orderData.shipping, 60);
    assert.equal(orderData.total, 1464);
  });

  it("allows phone-verified cancel only for প্রক্রিয়াধীন orders", async () => {
    // ORD-1042 is ডেলিভারি সম্পন্ন -> 409
    const deliveredCancel = await fetch(`${baseUrl}/api/orders/ORD-1042/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "01711223344" }),
    });
    assert.equal(deliveredCancel.status, 409);

    // ORD-1043 wrong phone -> 403
    const wrongPhoneCancel = await fetch(`${baseUrl}/api/orders/ORD-1043/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "01999999999" }),
    });
    assert.equal(wrongPhoneCancel.status, 403);

    // ORD-1043 right phone (in Bengali digits) -> 200
    const okCancel = await fetch(`${baseUrl}/api/orders/ORD-1043/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: "০১৭১২৩৪৫৬৭৮" }),
    });
    assert.equal(okCancel.status, 200);
    const canceled = await okCancel.json();
    assert.equal(canceled.status, "বাতিল");
  });

  it("validates contact messages and rejects whitespace/oversized payloads", async () => {
    const emptyRes = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "   ", phone: "01712345678", message: "hello" }),
    });
    assert.equal(emptyRes.status, 400);

    const longRes = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "আরিফ",
        phone: "01712345678",
        message: "ক".repeat(2001),
      }),
    });
    assert.equal(longRes.status, 400);

    const validRes = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "আরিফুর রহমান",
        phone: "০১৭১২৩৪৫৬৭৮",
        email: "arif@example.com",
        message: "পণ্য সম্পর্কে জানতে চাই।",
      }),
    });
    assert.equal(validRes.status, 201);
    const saved = await validRes.json();
    assert.equal(saved.ok, true);
  });

  it("enforces CORS origin restriction and returns JSON on 404/malformed JSON", async () => {
    const evilCors = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(evilCors.headers.get("access-control-allow-origin"), null);

    const goodCors = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    assert.equal(goodCors.headers.get("access-control-allow-origin"), "http://localhost:5173");

    const notFound = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(notFound.status, 404);
    const nfBody = await notFound.json();
    assert.equal(nfBody.error, "Not found");

    const badJson = await fetch(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJson.status, 400);
    const bjBody = await badJson.json();
    assert.equal(bjBody.error, "Invalid JSON payload");
  });

  it("migrates a genuinely legacy orders schema without new columns and normalizes bKash paymentNumber", async () => {
    const legacyDir = fs.mkdtempSync(path.join(os.tmpdir(), "shuddho-legacy-"));
    const legacyDbPath = path.join(legacyDir, "legacy.db");
    try {
      const legacyDb = new DatabaseSync(legacyDbPath);
      legacyDb.exec(`
        CREATE TABLE products (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL,
          price INTEGER NOT NULL, regular_price INTEGER NOT NULL,
          on_sale INTEGER NOT NULL DEFAULT 0, discount_percent INTEGER NOT NULL DEFAULT 0,
          category_slug TEXT NOT NULL, category_name TEXT NOT NULL,
          thumbnail TEXT NOT NULL, rating REAL NOT NULL DEFAULT 4.8,
          review_count INTEGER NOT NULL DEFAULT 0, in_stock INTEGER NOT NULL DEFAULT 1,
          origin TEXT NOT NULL, default_variant TEXT NOT NULL,
          short_description TEXT, description TEXT
        );
        CREATE TABLE product_variants (
          id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL,
          label TEXT NOT NULL, price INTEGER NOT NULL, regular_price INTEGER NOT NULL
        );
        CREATE TABLE coupons (
          code TEXT PRIMARY KEY, type TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE orders (
          id TEXT PRIMARY KEY, order_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'প্রক্রিয়াধীন',
          subtotal INTEGER NOT NULL, discount INTEGER NOT NULL DEFAULT 0,
          shipping INTEGER NOT NULL, total INTEGER NOT NULL, coupon TEXT,
          customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL,
          customer_email TEXT, customer_address TEXT NOT NULL,
          delivery_area TEXT NOT NULL, payment_method TEXT NOT NULL,
          note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE order_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL,
          product_id INTEGER NOT NULL, name TEXT NOT NULL, variant_label TEXT NOT NULL,
          quantity INTEGER NOT NULL, unit_price INTEGER NOT NULL, thumbnail TEXT
        );
        CREATE TABLE contact_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL,
          email TEXT, subject TEXT NOT NULL, message TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
      legacyDb.close();

      const dbModulePath = pathToFileURL(path.resolve(__dirname, "..", "apps", "api", "src", "db", "database.js")).href;
      const child = spawnSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `import { db } from ${JSON.stringify(dbModulePath)}; const cols = db.prepare("PRAGMA table_info(orders)").all().map(c => c.name); console.log(JSON.stringify(cols));`,
        ],
        { env: { ...process.env, DATABASE_PATH: legacyDbPath }, encoding: "utf8" }
      );
      assert.equal(child.status, 0, child.stderr);
      const migratedCols = new Set(JSON.parse(child.stdout.trim()));
      for (const col of ["payment_number", "payment_trx_id", "courier", "tracking_code", "timeline"]) {
        assert.ok(migratedCols.has(col), `Expected migrated column ${col}`);
      }

      // Also check Bengali digit normalization in paymentNumber for bkash
      const bkashRes = await fetch(`${baseUrl}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
          customer: {
            name: "বিকাশ ক্রেতা",
            phone: "+8801712345678",
            address: "ঢাকা",
            area: "dhaka",
            paymentMethod: "bkash",
            paymentNumber: "০১৭১২৩৪৫৬৭৮",
            paymentTrxId: "TRX889900",
          },
        }),
      });
      assert.equal(bkashRes.status, 201);
      const bkashBody = await bkashRes.json();
      assert.equal(bkashBody.order.customer.phone, "01712345678");
      assert.equal(bkashBody.order.customer.paymentNumber, "01712345678");
    } finally {
      fs.rmSync(legacyDir, { recursive: true, force: true });
    }
  });

  it("ignores client-supplied order_date, enforces quantity <= 999 and field max-length bounds", async () => {
    const qtyTooHigh = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1000 }],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(qtyTooHigh.status, 400);

    const longDivision = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          division: "ঢ".repeat(101),
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(longDivision.status, 400);

    const longNote = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          note: "ক".repeat(501),
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(longNote.status, 400);

    const longCardRef = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "card",
          paymentNumber: "1".repeat(65),
          paymentTrxId: "TRX123456",
        },
      }),
    });
    assert.equal(longCardRef.status, 400);

    const longTrx = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: {
          name: "টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "card",
          paymentNumber: "4242",
          paymentTrxId: "T".repeat(65),
        },
      }),
    });
    assert.equal(longTrx.status, 400);

    const forgedDateRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_date: "1999-01-01-TAMPERED",
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: {
          name: "তারিখ টেস্ট",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(forgedDateRes.status, 201);
    const forgedBody = await forgedDateRes.json();
    assert.notEqual(forgedBody.order.order_date, "1999-01-01-TAMPERED");
  });

  it("validates and applies dynamic coupons from database", async () => {
    db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)").run("EID25", "percent", 25);

    const valRes = await fetch(`${baseUrl}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "eid25" }),
    });
    assert.equal(valRes.status, 200);
    const valBody = await valRes.json();
    assert.equal(valBody.ok, true);
    assert.equal(valBody.coupon.code, "EID25");
    assert.equal(valBody.coupon.type, "percent");
    assert.equal(valBody.coupon.value, 25);

    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        coupon: "EID25",
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 2 }],
        customer: {
          name: "কুপন ক্রেতা",
          phone: "01712345678",
          address: "ঢাকা",
          area: "dhaka",
          paymentMethod: "cod",
        },
      }),
    });
    assert.equal(orderRes.status, 201);
    const orderBody = await orderRes.json();
    assert.equal(orderBody.order.subtotal, 1000);
    assert.equal(orderBody.order.discount, 250);
    assert.equal(orderBody.order.shipping, 60);
    assert.equal(orderBody.order.total, 810);
  });

  it("enforces Username/Password login, 4-role RBAC, Staff CRUD, and Change Password", async () => {
    // 1. Login with seeded admin username & password
    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "wrong-password" }),
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "test-admin-secret" }),
    });
    assert.equal(adminLogin.status, 200);
    const adminBody = await adminLogin.json();
    assert.equal(adminBody.ok, true);
    assert.equal(adminBody.user.role, "admin");
    assert.ok(adminBody.token);
    const adminHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminBody.token}`,
    };

    // 2. Last-admin & self-delete/disable guardrails
    const selfDisable = await fetch(`${baseUrl}/api/admin/staff/${adminBody.user.id}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ active: false }),
    });
    assert.equal(selfDisable.status, 400);

    const selfDelete = await fetch(`${baseUrl}/api/admin/staff/${adminBody.user.id}`, {
      method: "DELETE",
      headers: adminHeaders,
    });
    assert.equal(selfDelete.status, 400);

    // 3. Create manager, moderator, cashier staff accounts
    const createRoleUser = async (username, fullName, role, password) => {
      const res = await fetch(`${baseUrl}/api/admin/staff`, {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({ username, fullName, role, password }),
      });
      assert.equal(res.status, 201, `Failed creating ${role}`);
      return res.json();
    };

    const mgr = await createRoleUser("mgr_one", "ম্যানেজার ওয়ান", "manager", "mgrpass123");
    const mod = await createRoleUser("mod_one", "মডারেটর ওয়ান", "moderator", "modpass123");
    const cash = await createRoleUser("cash_one", "ক্যাশিয়ার ওয়ান", "cashier", "cashpass123");

    const loginAs = async (username, password) => {
      const res = await fetch(`${baseUrl}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      return {
        user: data.user,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.token}` },
      };
    };

    const mgrAuth = await loginAs("mgr_one", "mgrpass123");
    const modAuth = await loginAs("mod_one", "modpass123");
    const cashAuth = await loginAs("cash_one", "cashpass123");

    // 4. Verify Manager RBAC (can manage products/orders, forbidden from staff & backup)
    assert.equal((await fetch(`${baseUrl}/api/orders`, { headers: mgrAuth.headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/staff`, { headers: mgrAuth.headers })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/backup`, { headers: mgrAuth.headers })).status, 403);

    // 5. Verify Moderator RBAC (can view inbox/reviews/media/analytics, forbidden from orders/products/staff)
    assert.equal((await fetch(`${baseUrl}/api/admin/analytics`, { headers: modAuth.headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/contact`, { headers: modAuth.headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/reviews`, { headers: modAuth.headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/media`, { headers: modAuth.headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/orders`, { headers: modAuth.headers })).status, 403);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/products`, {
          method: "POST",
          headers: modAuth.headers,
          body: JSON.stringify({ name: "Test", price: 100 }),
        })
      ).status,
      403
    );

    // 6. Verify Cashier RBAC (can read/update orders & read coupons, forbidden from coupon write/inbox/products/staff)
    assert.equal((await fetch(`${baseUrl}/api/orders`, { headers: cashAuth.headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/coupons`, { headers: cashAuth.headers })).status, 200);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/coupons`, {
          method: "POST",
          headers: cashAuth.headers,
          body: JSON.stringify({ code: "CASH50", type: "percent", value: 50 }),
        })
      ).status,
      403
    );
    assert.equal((await fetch(`${baseUrl}/api/contact`, { headers: cashAuth.headers })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/staff`, { headers: cashAuth.headers })).status, 403);

    // 7. Self-service Change Password for Cashier
    const badChange = await fetch(`${baseUrl}/api/admin/change-password`, {
      method: "POST",
      headers: cashAuth.headers,
      body: JSON.stringify({ currentPassword: "wrong", newPassword: "newcash456" }),
    });
    assert.equal(badChange.status, 401);

    const okChange = await fetch(`${baseUrl}/api/admin/change-password`, {
      method: "POST",
      headers: cashAuth.headers,
      body: JSON.stringify({ currentPassword: "cashpass123", newPassword: "newcash456" }),
    });
    assert.equal(okChange.status, 200);

    // Old password rejected, new password accepted
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: "cash_one", password: "cashpass123" }),
        })
      ).status,
      401
    );
    await loginAs("cash_one", "newcash456");

    // 8. Admin disables Moderator -> existing token immediately rejected (401) & login blocked (403)
    const disableMod = await fetch(`${baseUrl}/api/admin/staff/${mod.id}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ active: false, fullName: "মডারেটর (নিষ্ক্রিয়)" }),
    });
    assert.equal(disableMod.status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/verify`, { headers: modAuth.headers })).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: "mod_one", password: "modpass123" }),
        })
      ).status,
      403
    );

    // 9. Admin edits Manager role -> verify updated role, then deletes staff accounts
    const editMgr = await fetch(`${baseUrl}/api/admin/staff/${mgr.id}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ fullName: "সিনিয়র ম্যানেজার" }),
    });
    assert.equal(editMgr.status, 200);
    assert.equal((await editMgr.json()).fullName, "সিনিয়র ম্যানেজার");

    assert.equal((await fetch(`${baseUrl}/api/admin/staff/${mgr.id}`, { method: "DELETE", headers: adminHeaders })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/staff/${mod.id}`, { method: "DELETE", headers: adminHeaders })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/staff/${cash.id}`, { method: "DELETE", headers: adminHeaders })).status, 200);
  });

  it("handles edge cases: duplicate product ID, SVG upload block, negative delivery fee clamp, bad IDs, and phone formats", async () => {
    const adminHeaders = { "Content-Type": "application/json", "X-Admin-Key": "test-admin-secret" };

    // 1. Duplicate product ID -> 409
    const dupProd = await fetch(`${baseUrl}/api/products`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ id: 1058, name: "ডুপ্লিকেট", price: 100 }),
    });
    assert.equal(dupProd.status, 409);

    // 2. SVG upload blocked -> 400
    const svgUpload = await fetch(`${baseUrl}/api/admin/upload`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ filename: "xss.svg", dataUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" }),
    });
    assert.equal(svgUpload.status, 400);

    // 3. Negative delivery fees clamped to >= 0
    const negDelivery = await fetch(`${baseUrl}/api/admin/settings/delivery`, {
      method: "PUT",
      headers: adminHeaders,
      body: JSON.stringify({
        value: { insideDhakaFee: -50, outsideDhakaFee: -10, freeShippingThreshold: -500, bkashNumber: "01712-345678", nagadNumber: "01712-345678" },
      }),
    });
    assert.equal(negDelivery.status, 200);
    const delBody = await negDelivery.json();
    assert.equal(delBody.settings.delivery.insideDhakaFee, 0);
    assert.equal(delBody.settings.delivery.outsideDhakaFee, 0);
    assert.equal(delBody.settings.delivery.freeShippingThreshold, 0);

    // Restore standard delivery fees
    await fetch(`${baseUrl}/api/admin/settings/delivery`, {
      method: "PUT",
      headers: adminHeaders,
      body: JSON.stringify({
        value: { insideDhakaFee: 60, outsideDhakaFee: 120, freeShippingThreshold: 1500, bkashNumber: "01712-345678", nagadNumber: "01712-345678" },
      }),
    });

    // 4. Invalid contact/review IDs -> 400 / 404
    assert.equal((await fetch(`${baseUrl}/api/contact/abc`, { method: "PATCH", headers: adminHeaders, body: JSON.stringify({ is_read: true }) })).status, 400);
    assert.equal((await fetch(`${baseUrl}/api/products/1058/reviews/999999`, { method: "DELETE", headers: adminHeaders })).status, 404);

    // 5. Invalid coupon or variant in order -> 400
    const badCouponOrder = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        coupon: "FAKECOUPON",
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: { name: "টেস্ট", phone: "008801712345678", address: "ঢাকা", area: "dhaka", paymentMethod: "cod" },
      }),
    });
    assert.equal(badCouponOrder.status, 400);

    const badVariantOrder = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১০ কেজি ফ্রি", quantity: 1 }],
        customer: { name: "টেস্ট", phone: "1712345678", address: "ঢাকা", area: "dhaka", paymentMethod: "cod" },
      }),
    });
    assert.equal(badVariantOrder.status, 400);

    // 6. 00880 + 10-digit BD phone normalization succeeds
    const intlOrder = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: { name: "ইন্টারন্যাশনাল ক্রেতা", phone: "008801712345678", address: "ঢাকা", area: "dhaka", paymentMethod: "cod" },
      }),
    });
    assert.equal(intlOrder.status, 201);
    const intlBody = await intlOrder.json();
    assert.equal(intlBody.order.customer.phone, "01712345678");

    // 7. PATCH /api/orders/:id updates timeline milestones
    const shipRes = await fetch(`${baseUrl}/api/orders/${intlBody.id}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ status: "পাঠানো হয়েছে", courier: "Pathao Courier", trackingCode: "PT-777" }),
    });
    assert.equal(shipRes.status, 200);
    const shipped = await shipRes.json();
    assert.equal(shipped.status, "পাঠানো হয়েছে");
    assert.equal(shipped.timeline[2].done, true);

    // 8. Last-active-admin demotion blocked (409), multi-admin role change allowed (200)
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "test-admin-secret" }),
    }).then((r) => r.json());
    const bearerHdr = { "Content-Type": "application/json", Authorization: `Bearer ${loginRes.token}` };

    const demoteLast = await fetch(`${baseUrl}/api/admin/staff/${loginRes.user.id}`, {
      method: "PATCH",
      headers: bearerHdr,
      body: JSON.stringify({ role: "manager" }),
    });
    assert.equal(demoteLast.status, 409);

    const secondAdmin = await fetch(`${baseUrl}/api/admin/staff`, {
      method: "POST",
      headers: bearerHdr,
      body: JSON.stringify({ username: "admin_two", fullName: "Second Admin", role: "admin", password: "admin2pass" }),
    }).then((r) => r.json());
    assert.equal(secondAdmin.role, "admin");

    const demoteSecond = await fetch(`${baseUrl}/api/admin/staff/${secondAdmin.id}`, {
      method: "PATCH",
      headers: bearerHdr,
      body: JSON.stringify({ role: "cashier" }),
    });
    assert.equal(demoteSecond.status, 200);
    assert.equal((await demoteSecond.json()).role, "cashier");

    await fetch(`${baseUrl}/api/admin/staff/${secondAdmin.id}`, { method: "DELETE", headers: bearerHdr });

    // 9. 0% percent coupon & empty category name rejected (400)
    const zeroCoupon = await fetch(`${baseUrl}/api/admin/coupons`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ code: "ZERO0", type: "percent", value: 0 }),
    });
    assert.equal(zeroCoupon.status, 400);

    const emptyCatPatch = await fetch(`${baseUrl}/api/admin/categories/ghee`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ name: "   " }),
    });
    assert.equal(emptyCatPatch.status, 400);
  });

  it("loads .env files without overwriting process.env and fails closed in production without strong secrets", async () => {
    const { loadEnvFiles } = await import("../apps/api/src/utils/env.js");
    const envTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shuddho-env-"));
    try {
      const customEnvPath = path.join(envTmpDir, ".env");
      fs.writeFileSync(
        customEnvPath,
        'ADMIN_API_KEY="from-file-ignored"\nSHUDDHO_TEST_ENV_VAR=\'loaded-from-env-file\'\n',
      );
      delete process.env.SHUDDHO_TEST_ENV_VAR;
      loadEnvFiles([customEnvPath]);
      assert.equal(process.env.SHUDDHO_TEST_ENV_VAR, "loaded-from-env-file");
      assert.equal(process.env.ADMIN_API_KEY, "test-admin-secret");
    } finally {
      delete process.env.SHUDDHO_TEST_ENV_VAR;
      fs.rmSync(envTmpDir, { recursive: true, force: true });
    }

    const prevNodeEnv = process.env.NODE_ENV;
    const prevTokenSecret = process.env.ADMIN_TOKEN_SECRET;
    const prevApiKey = process.env.ADMIN_API_KEY;
    try {
      const { getAdminKey, issueAdminToken } = await import("../apps/api/src/middleware/adminAuth.js");
      process.env.NODE_ENV = "production";
      process.env.ADMIN_API_KEY = "shuddho-admin-dev";
      process.env.ADMIN_TOKEN_SECRET = "shuddho-admin-dev";
      assert.equal(getAdminKey(), null);
      assert.throws(() => issueAdminToken({ id: 1, username: "admin", role: "admin" }));
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevTokenSecret === undefined) delete process.env.ADMIN_TOKEN_SECRET;
      else process.env.ADMIN_TOKEN_SECRET = prevTokenSecret;
      process.env.ADMIN_API_KEY = prevApiKey;
    }
  });

  it("resets orders and analytics for Super Admin only after RESET + password verification while preserving catalog", async () => {
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "test-admin-secret" }),
    }).then((r) => r.json());
    const adminBearer = { "Content-Type": "application/json", Authorization: `Bearer ${loginRes.token}` };

    // Ensure at least one order exists before reset
    const preAnalytics = await fetch(`${baseUrl}/api/admin/analytics`, { headers: adminBearer }).then((r) => r.json());
    assert.ok(preAnalytics.totalOrders >= 1);
    const productsBefore = await fetch(`${baseUrl}/api/products`).then((r) => r.json());
    assert.ok(productsBefore.count > 0);

    // 1. System API key cannot trigger destructive reset
    const sysRes = await fetch(`${baseUrl}/api/admin/reset-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Key": "test-admin-secret" },
      body: JSON.stringify({ confirmText: "RESET", password: "test-admin-secret" }),
    });
    assert.equal(sysRes.status, 400);

    // 2. Cashier role is forbidden (403)
    const cashier = await fetch(`${baseUrl}/api/admin/staff`, {
      method: "POST",
      headers: adminBearer,
      body: JSON.stringify({ username: "reset_cashier", fullName: "Cashier", role: "cashier", password: "cashier-password" }),
    }).then((r) => r.json());
    const cashierLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "reset_cashier", password: "cashier-password" }),
    }).then((r) => r.json());
    const cashierRes = await fetch(`${baseUrl}/api/admin/reset-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cashierLogin.token}` },
      body: JSON.stringify({ confirmText: "RESET", password: "cashier-password" }),
    });
    assert.equal(cashierRes.status, 403);
    await fetch(`${baseUrl}/api/admin/staff/${cashier.id}`, { method: "DELETE", headers: adminBearer });

    // 3. Wrong confirmText rejected (400) & wrong password rejected (401)
    const badTextRes = await fetch(`${baseUrl}/api/admin/reset-orders`, {
      method: "POST",
      headers: adminBearer,
      body: JSON.stringify({ confirmText: "clear", password: "test-admin-secret" }),
    });
    assert.equal(badTextRes.status, 400);

    const badPassRes = await fetch(`${baseUrl}/api/admin/reset-orders`, {
      method: "POST",
      headers: adminBearer,
      body: JSON.stringify({ confirmText: "RESET", password: "wrong-password" }),
    });
    assert.equal(badPassRes.status, 401);

    // 4. Valid RESET + password wipes orders & analytics while keeping catalog intact
    const resetRes = await fetch(`${baseUrl}/api/admin/reset-orders`, {
      method: "POST",
      headers: adminBearer,
      body: JSON.stringify({ confirmText: "RESET", password: "test-admin-secret" }),
    });
    assert.equal(resetRes.status, 200);
    const resetBody = await resetRes.json();
    assert.equal(resetBody.ok, true);
    assert.ok(resetBody.deletedOrders >= 1);

    const postAnalytics = await fetch(`${baseUrl}/api/admin/analytics`, { headers: adminBearer }).then((r) => r.json());
    assert.equal(postAnalytics.totalOrders, 0);
    assert.equal(postAnalytics.totalRevenue, 0);
    assert.equal(postAnalytics.topProducts.length, 0);

    const productsAfter = await fetch(`${baseUrl}/api/products`).then((r) => r.json());
    assert.equal(productsAfter.count, productsBefore.count);
    assert.equal(postAnalytics.totalProducts, preAnalytics.totalProducts);
    assert.equal(postAnalytics.activeCoupons, preAnalytics.activeCoupons);

    // 5. Placing a new order afterwards restarts cleanly at ORD-1043
    const nextOrder = await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "১ কেজি", quantity: 1 }],
        customer: { name: "নতুন ক্রেতা", phone: "01712345678", address: "ঢাকা", area: "dhaka", paymentMethod: "cod" },
      }),
    });
    assert.equal(nextOrder.status, 201);
    const nextOrderBody = await nextOrder.json();
    assert.equal(nextOrderBody.id, "ORD-1043");
  });
});
