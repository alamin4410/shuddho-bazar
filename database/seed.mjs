import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "../apps/api/src/utils/rbac.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "shuddho_bazar.db");
const schemaPath = path.join(__dirname, "schema.sql");
const productsTsPath = path.join(__dirname, "..", "apps", "web", "src", "data", "products.ts");

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON;");
db.exec(fs.readFileSync(schemaPath, "utf8"));

// Idempotent column migrations for existing databases
const orderCols = new Set(db.prepare("PRAGMA table_info(orders)").all().map((c) => c.name));
const extraOrderCols = [
  ["division", "TEXT"],
  ["district", "TEXT"],
  ["upazila", "TEXT"],
  ["union_name", "TEXT"],
  ["payment_number", "TEXT"],
  ["payment_trx_id", "TEXT"],
  ["courier", "TEXT"],
  ["tracking_code", "TEXT"],
  ["estimated_delivery", "TEXT"],
  ["timeline", "TEXT"],
];
for (const [col, def] of extraOrderCols) {
  if (!orderCols.has(col)) {
    db.exec(`ALTER TABLE orders ADD COLUMN ${col} ${def};`);
  }
}

// Parse PRODUCTS array from frontend/src/data/products.ts
const rawTs = fs.readFileSync(productsTsPath, "utf8");
const marker = "export const PRODUCTS: Product[] = ";
const idx = rawTs.indexOf(marker);
if (idx === -1) throw new Error("Could not locate PRODUCTS array in products.ts");
const jsonSlice = rawTs.slice(idx + marker.length).trim().replace(/;\s*$/, "");
const products = JSON.parse(jsonSlice);

db.exec("BEGIN IMMEDIATE");
try {
  db.exec(`
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM images;
    DELETE FROM reviews;
    DELETE FROM product_variants;
    DELETE FROM products;
    DELETE FROM coupons;
  `);

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, name, slug, price, regular_price, on_sale, discount_percent,
      category_slug, category_name, thumbnail, rating, review_count,
      in_stock, origin, default_variant, short_description, description,
      is_bestseller, is_hero
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertVariant = db.prepare(`
    INSERT INTO product_variants (product_id, label, price, regular_price)
    VALUES (?, ?, ?, ?)
  `);

  const insertImage = db.prepare(`
    INSERT INTO images (product_id, url, sort_order)
    VALUES (?, ?, ?)
  `);

  const insertReview = db.prepare(`
    INSERT INTO reviews (product_id, author, location, review_date, comment, rating, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const bestsellerIds = new Set([1058, 1271, 159, 155, 150, 145, 140, 1053]);
  const heroIds = new Set([1058, 38, 106, 1271, 132, 140]);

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
      p.description || "",
      bestsellerIds.has(p.id) ? 1 : 0,
      heroIds.has(p.id) ? 1 : 0
    );
    for (const v of p.variants || []) {
      insertVariant.run(p.id, v.label, v.price, v.regular_price);
    }
    for (let i = 0; i < (p.images || []).length; i++) {
      const url = p.images[i];
      if (url && String(url).trim()) {
        insertImage.run(p.id, url, i);
      }
    }
    for (const r of p.reviews || []) {
      insertReview.run(
        p.id,
        r.author,
        r.location || "",
        r.date || "",
        r.comment || "",
        Math.min(5, Math.max(1, Number(r.rating) || 5)),
        r.verified ? 1 : 0
      );
    }
  }

  const insertCoupon = db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)");
  insertCoupon.run("SHUDDHO10", "percent", 10);
  insertCoupon.run("FREEDEL", "free_shipping", 0);

  const sampleTimeline = JSON.stringify([
    { step: "অর্ডার গৃহীত", time: "১৮ ডিসেম্বর, ১০:১৫ AM", detail: "আপনার অর্ডার সফলভাবে নিশ্চিত হয়েছে", done: true },
    { step: "প্রস্তুত হচ্ছে", time: "১৮ ডিসেম্বর, ০২:৩০ PM", detail: "মান যাচাই ও ইকো-ফ্রেন্ডলি প্যাকেজিং সম্পন্ন", done: true },
    { step: "কুরিয়ারে হস্তান্তর", time: "১৯ ডিসেম্বর, ০৯:৪৫ AM", detail: "Steadfast Express হাব-এ প্রেরণ করা হয়েছে", done: true },
    { step: "ডেলিভারি সম্পন্ন", time: "২০ ডিসেম্বর, ০৩:১০ PM", detail: "গ্রাহকের ঠিকানায় নিরাপদে পৌঁছে দেওয়া হয়েছে", done: true },
  ]);

  db.prepare(`
    INSERT INTO orders (
      id, order_date, status, subtotal, discount, shipping, total, coupon,
      customer_name, customer_phone, customer_email, customer_address,
      delivery_area, payment_method, courier, tracking_code, estimated_delivery, timeline, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
    "ডেলিভারি সম্পন্ন (২০ ডিসেম্বর, ২০২৬)",
    sampleTimeline,
    "দুপুরের আগে ডেলিভারি দেবেন।"
  );

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertOrderItem.run("ORD-1042", 1058, "পাবনা ডেইরি বিশুদ্ধ ঘি", "৫০০ গ্রাম", 1, 560, "/images/hd/shuddho-ghee.jpg");
  insertOrderItem.run("ORD-1042", 1271, "প্রিমিয়াম চা - 1KG", "১ কেজি", 2, 500, "/images/hd/shuddho-tea.jpg");

  const initialAdminPw =
    process.env.ADMIN_INITIAL_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_API_KEY ||
    "shuddho-admin-dev";
  const { salt: adminSalt, hash: adminHash } = hashPassword(initialAdminPw);
  db.prepare(`
    INSERT OR IGNORE INTO admin_users (username, full_name, role, password_hash, password_salt, active)
    VALUES (?, ?, 'admin', ?, ?, 1)
  `).run("admin", "সুপার অ্যাডমিন", adminHash, adminSalt);

  db.exec("COMMIT");
  console.log(`Seeded ${products.length} products, 2 coupons, and sample order ORD-1042 into ${dbPath}`);
} catch (err) {
  db.exec("ROLLBACK");
  throw err;
}
