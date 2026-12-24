import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "shuddho_bazar.db");
const schemaPath = path.join(__dirname, "schema.sql");
const productsTsPath = path.join(__dirname, "..", "frontend", "src", "data", "products.ts");

const db = new DatabaseSync(dbPath);
db.exec(fs.readFileSync(schemaPath, "utf8"));

// Parse PRODUCTS array from frontend/src/data/products.ts
const rawTs = fs.readFileSync(productsTsPath, "utf8");
const marker = "export const PRODUCTS: Product[] = ";
const idx = rawTs.indexOf(marker);
if (idx === -1) throw new Error("Could not locate PRODUCTS array in products.ts");
const jsonSlice = rawTs.slice(idx + marker.length).trim().replace(/;\s*$/, "");
const products = JSON.parse(jsonSlice);

db.exec("DELETE FROM order_items; DELETE FROM orders; DELETE FROM product_variants; DELETE FROM products; DELETE FROM coupons;");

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

const insertCoupon = db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1)");
insertCoupon.run("SHUDDHO10", "percent", 10);
insertCoupon.run("FREEDEL", "free_shipping", 0);

// Seed demo order ORD-1042
db.prepare(`
  INSERT INTO orders (
    id, order_date, status, subtotal, discount, shipping, total, coupon,
    customer_name, customer_phone, customer_email, customer_address,
    delivery_area, payment_method, note
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`).run(
  "ORD-1042",
  "১৮ ডিসেম্বর, ২০২৬",
  "ডেলিভারি সম্পন্ন",
  1560,
  156,
  0,
  1404,
  "SHUDDHO10",
  "রাশেদুল করিম",
  "01711223344",
  "rashed@example.com",
  "বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫",
  "dhaka",
  "bkash",
  "দুপুরের আগে ডেলিভারি দেবেন।"
);

const insertOrderItem = db.prepare(`
  INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
insertOrderItem.run("ORD-1042", 1058, "পাবনা ডেইরি বিশুদ্ধ ঘি", "৫০০ গ্রাম", 1, 560, "/images/hd/ghee-hd-1.jpg");
insertOrderItem.run("ORD-1042", 1271, "প্রিমিয়াম চা - 1KG", "১ কেজি", 2, 500, "/images/hd/tea-jar-1.jpg");

console.log(`Seeded ${products.length} products, 2 coupons, and sample order ORD-1042 into ${dbPath}`);
