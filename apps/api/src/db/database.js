import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { loadEnvFiles } from "../utils/env.js";
import { hashPassword } from "../utils/rbac.js";

loadEnvFiles();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..", "..", "..", "..");
const rawDbEnv = process.env.DATABASE_PATH;
const resolveRelativeDb = (rel) => {
  const fromRoot = path.resolve(rootDir, rel);
  if (fs.existsSync(fromRoot) || fs.existsSync(path.dirname(fromRoot))) return fromRoot;
  return path.resolve(rootDir, rel.replace(/^(?:\.\.[/\\])+/, ""));
};
const dbFile = !rawDbEnv
  ? path.resolve(rootDir, "database", "shuddho_bazar.db")
  : rawDbEnv === ":memory:"
    ? ":memory:"
    : path.isAbsolute(rawDbEnv)
      ? rawDbEnv
      : resolveRelativeDb(rawDbEnv);

const schemaFile = path.resolve(rootDir, "database", "schema.sql");

export const db = new DatabaseSync(dbFile);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA synchronous = NORMAL;");
db.exec("PRAGMA busy_timeout = 10000;");
db.exec("PRAGMA foreign_keys = ON;");
db.exec(fs.readFileSync(schemaFile, "utf8"));

// Performance indexes for high-concurrency read/write workloads
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
  CREATE INDEX IF NOT EXISTS idx_products_category_slug ON products(category_slug);
  CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);
  CREATE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username);
`);

// Idempotent column migrations for pre-existing shuddho_bazar.db files
function ensureColumns(table, cols) {
  const existing = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [col, type] of cols) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type};`);
    }
  }
}

ensureColumns("orders", [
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
]);

ensureColumns("products", [
  ["is_bestseller", "INTEGER NOT NULL DEFAULT 0"],
  ["is_hero", "INTEGER NOT NULL DEFAULT 0"],
]);

ensureColumns("contact_messages", [
  ["is_read", "INTEGER NOT NULL DEFAULT 0"],
]);

// Seed default categories if empty
const catCount = db.prepare("SELECT COUNT(*) AS c FROM categories").get().c;
if (catCount === 0) {
  const defaultCategories = [
    { slug: "ghee", name: "খাঁটি ঘি", icon: "Droplets", sort_order: 1 },
    { slug: "oil", name: "ঘানি ভাঙা তেল", icon: "Sprout", sort_order: 2 },
    { slug: "honey", name: "প্রাকৃতিক মধু", icon: "Sparkles", sort_order: 3 },
    { slug: "dates", name: "খেজুর", icon: "Leaf", sort_order: 4 },
    { slug: "nuts", name: "বাদাম ও বীজ", icon: "Nut", sort_order: 5 },
    { slug: "herbs", name: "ভেষজ ও চা", icon: "Leaf", sort_order: 6 },
    { slug: "spices", name: "খাঁটি মসলা", icon: "Flame", sort_order: 7 },
    { slug: "wellness", name: "সুস্থতা", icon: "HeartPulse", sort_order: 8 },
  ];
  const insertCat = db.prepare(
    "INSERT OR IGNORE INTO categories (slug, name, icon, sort_order, active) VALUES (?, ?, ?, ?, 1)"
  );
  for (const c of defaultCategories) {
    insertCat.run(c.slug, c.name, c.icon, c.sort_order);
  }
}

// Default site settings (CMS)
const DEFAULT_SITE_SETTINGS = {
  brand: {
    name: "শুদ্ধ বাজার",
    tagline: "প্রান্তিক খামারি ও উৎপাদকদের কাছ থেকে সরাসরি সংগৃহীত খাঁটি ও প্রাকৃতিক খাদ্যপণ্য।",
    phone: "+৮৮০ ১৭১২-৩৪৫৬৭৮",
    email: "hello@shuddhobazar.com",
    address: "বাড়ি ১৮, রোড ৪, ধানমন্ডি, ঢাকা-১২০৫",
    copyright: "© ২০২৬ শুদ্ধ বাজার। সর্বস্বত্ব সংরক্ষিত।",
  },
  hero: {
    badge: "প্রাকৃতিক পণ্য সেরা",
    title: "সুস্থতার জন্য প্রকৃতির উপহার",
    subtitle: "বিশুদ্ধ মধু, প্রাকৃতিক উপাদান — সুস্থ থাকুন, সবসময়।",
    primaryCta: "এখনই কিনুন",
    secondaryCta: "আমাদের সম্পর্কে",
    productIds: [1058, 38, 106, 1271, 132, 140],
    bannerImage: "",
  },
  trustBadges: [
    { title: "নিরাপদ ও বিশুদ্ধ", subtitle: "খাঁটি পণ্য" },
    { title: "দ্রুত ডেলিভারি", subtitle: "সারা দেশে" },
    { title: "সেরা সাপোর্ট", subtitle: "সব সময়" },
    { title: "বিশেষ অফার", subtitle: "নিয়মিত" },
  ],
  promo: {
    title: "প্রথম অর্ডারে ১০% ছাড় পান",
    subtitle: "কোড SHUDDHO10 সক্রিয় করে বিশেষ অফার উপভোগ করুন।",
    couponCode: "SHUDDHO10",
    image: "/images/hd/shuddho-honey.jpg",
  },
  delivery: {
    insideDhakaFee: 60,
    outsideDhakaFee: 120,
    freeShippingThreshold: 1500,
    bkashNumber: "01712-345678",
    nagadNumber: "01712-345678",
  },
  about: {
    heading: "আমাদের কথা — শুদ্ধ বাজার",
    subheading: "বাংলার প্রান্তিক খামারি ও কারিগরদের কাছ থেকে সরাসরি আপনার রান্নাঘরে খাঁটি, ভেজালমুক্ত ও প্রাকৃতিক খাদ্যপণ্য পৌঁছে দেওয়ার প্রতিশ্রুতি।",
    storyTitle: "কেন শুদ্ধ বাজার?",
    storyParagraph1: "বাজারে ভেজাল ও রাসায়নিকমুক্ত খাঁটি খাবার খুঁজে পাওয়া দিন দিন কঠিন হয়ে পড়ছে। শুদ্ধ বাজার সেই বিশ্বাসের জায়গা তৈরি করতে চায় — যেখানে পাবনার ঘি, সুন্দরবনের মধু, সিলেটের চা এবং বগুড়ার সরিষার তেল সরাসরি উৎস থেকে সংগ্রহ করে ল্যাব ও নিজস্ব মান যাচাইয়ের পর আপনার হাতে পৌঁছে দেওয়া হয়।",
    storyParagraph2: "আমরা মধ্যস্বত্বভোগী কমিয়ে প্রান্তিক কৃষক ও খামারিদের ন্যায্য মূল্য নিশ্চিত করি, এবং সাশ্রয়ী মূল্যে গ্রাহকদের হাতে সেরা মানের পণ্য তুলে দিই।",
  },
};

const insertSetting = db.prepare(
  "INSERT OR IGNORE INTO site_settings (key, value_json) VALUES (?, ?)"
);
for (const [key, value] of Object.entries(DEFAULT_SITE_SETTINGS)) {
  insertSetting.run(key, JSON.stringify(value));
}

// Bootstrap initial super admin account if admin_users table is empty
const adminCount = db.prepare("SELECT COUNT(*) AS c FROM admin_users").get().c;
if (adminCount === 0) {
  const initialPassword =
    process.env.ADMIN_INITIAL_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_API_KEY ||
    "shuddho-admin-dev";
  const { salt, hash } = hashPassword(initialPassword);
  db.prepare(
    `INSERT INTO admin_users (username, full_name, role, password_hash, password_salt, active)
     VALUES (?, ?, 'admin', ?, ?, 1)`
  ).run("admin", "সুপার অ্যাডমিন", hash, salt);
}

export function getAllSiteSettings() {
  const rows = db.prepare("SELECT key, value_json FROM site_settings").all();
  const merged = structuredClone(DEFAULT_SITE_SETTINGS);
  for (const row of rows) {
    try {
      merged[row.key] = JSON.parse(row.value_json);
    } catch {
      // keep default
    }
  }
  return merged;
}
