import { Router } from "express";
import { db } from "../db/database.js";
import { requirePermission } from "../middleware/adminAuth.js";

const router = Router();

function formatProduct(row, variantsStmt, imagesStmt, reviewsStmt) {
  return {
    ...row,
    on_sale: Boolean(row.on_sale),
    in_stock: Boolean(row.in_stock),
    is_bestseller: Boolean(row.is_bestseller),
    is_hero: Boolean(row.is_hero),
    categories: row.category_name ? [row.category_name] : [],
    category_slugs: row.category_slug ? [row.category_slug] : [],
    variants: variantsStmt.all(row.id),
    images: imagesStmt.all(row.id).map((img) => img.url),
    reviews: reviewsStmt.all(row.id).map((rev) => ({ ...rev, verified: Boolean(rev.verified) })),
  };
}

router.get("/", (req, res) => {
  const { category, q } = req.query;
  let rows = db.prepare("SELECT * FROM products ORDER BY id DESC").all();

  if (category && category !== "all") {
    rows = rows.filter((r) => r.category_slug === category);
  }
  if (q) {
    const term = String(q).trim().toLowerCase();
    rows = rows.filter((r) =>
      `${r.name} ${r.origin} ${r.category_name} ${r.category_slug}`.toLowerCase().includes(term)
    );
  }

  const variantsByProduct = new Map();
  for (const v of db.prepare("SELECT product_id, label, price, regular_price FROM product_variants").all()) {
    let list = variantsByProduct.get(v.product_id);
    if (!list) { list = []; variantsByProduct.set(v.product_id, list); }
    list.push({ label: v.label, price: v.price, regular_price: v.regular_price });
  }

  const imagesByProduct = new Map();
  for (const img of db.prepare("SELECT product_id, url FROM images ORDER BY sort_order ASC, id ASC").all()) {
    let list = imagesByProduct.get(img.product_id);
    if (!list) { list = []; imagesByProduct.set(img.product_id, list); }
    list.push(img.url);
  }

  const reviewsByProduct = new Map();
  for (const rev of db.prepare("SELECT id, product_id, author, location, review_date AS date, comment, rating, verified FROM reviews ORDER BY id ASC").all()) {
    let list = reviewsByProduct.get(rev.product_id);
    if (!list) { list = []; reviewsByProduct.set(rev.product_id, list); }
    list.push({
      id: rev.id,
      author: rev.author,
      location: rev.location,
      date: rev.date,
      comment: rev.comment,
      rating: rev.rating,
      verified: Boolean(rev.verified),
    });
  }

  const result = rows.map((row) => ({
    ...row,
    on_sale: Boolean(row.on_sale),
    in_stock: Boolean(row.in_stock),
    is_bestseller: Boolean(row.is_bestseller),
    is_hero: Boolean(row.is_hero),
    categories: row.category_name ? [row.category_name] : [],
    category_slugs: row.category_slug ? [row.category_slug] : [],
    variants: variantsByProduct.get(row.id) || [],
    images: imagesByProduct.get(row.id) || [],
    reviews: reviewsByProduct.get(row.id) || [],
  }));
  res.json({ count: result.length, products: result });
});

router.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid product ID" });
  }

  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ error: "Product not found" });

  const variantsStmt = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?");
  const imagesStmt = db.prepare("SELECT url FROM images WHERE product_id = ? ORDER BY sort_order ASC, id ASC");
  const reviewsStmt = db.prepare(
    "SELECT id, author, location, review_date AS date, comment, rating, verified FROM reviews WHERE product_id = ? ORDER BY id ASC"
  );

  res.json(formatProduct(row, variantsStmt, imagesStmt, reviewsStmt));
});

function makeSlug(name, id) {
  const clean = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "");
  return clean || `product-${id}`;
}

router.post("/", requirePermission("products:write"), (req, res) => {
  const b = req.body || {};
  const name = String(b.name ?? "").trim();
  const price = Number(b.price);
  const regularPrice = Number(b.regular_price ?? b.price);
  const categorySlug = String(b.category_slug ?? "").trim() || "wellness";
  const categoryName = String(b.category_name ?? "").trim() || categorySlug;
  const thumbnail = String(b.thumbnail ?? "").trim() || "/images/hd/ghee-hd-1.jpg";
  const origin = String(b.origin ?? "বাংলাদেশ").trim() || "বাংলাদেশ";
  const defaultVariant = String(b.default_variant ?? "৫০০ গ্রাম").trim() || "৫০০ গ্রাম";
  const shortDescription = String(b.short_description ?? "").trim();
  const description = String(b.description ?? "").trim();
  const inStock = b.in_stock === false || b.in_stock === 0 ? 0 : 1;
  const isBestseller = b.is_bestseller ? 1 : 0;
  const isHero = b.is_hero ? 1 : 0;

  if (!name) return res.status(400).json({ error: "পণ্যের নাম আবশ্যক।" });
  if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: "সঠিক মূল্য দিন।" });

  const safeRegular = Number.isFinite(regularPrice) && regularPrice >= price ? Math.round(regularPrice) : Math.round(price);
  const onSale = safeRegular > Math.round(price) ? 1 : 0;
  const discountPercent = onSale ? Math.round(((safeRegular - Math.round(price)) / safeRegular) * 100) : 0;

  const variants = Array.isArray(b.variants) && b.variants.length > 0
    ? b.variants
    : [{ label: defaultVariant, price: Math.round(price), regular_price: safeRegular }];
  const images = Array.isArray(b.images) && b.images.length > 0
    ? b.images.filter((u) => typeof u === "string" && u.trim() !== "")
    : [thumbnail];

  try {
    db.exec("BEGIN IMMEDIATE");
    const maxId = db.prepare("SELECT COALESCE(MAX(id), 1300) AS m FROM products").get().m;
    const requestedId = Number(b.id);
    if (Number.isInteger(requestedId) && requestedId > 0) {
      const dup = db.prepare("SELECT id FROM products WHERE id = ?").get(requestedId);
      if (dup) {
        db.exec("ROLLBACK");
        return res.status(409).json({ error: "এই প্রোডাক্ট ID আগে থেকেই ব্যবহৃত হচ্ছে।" });
      }
    }
    const newId = Number.isInteger(requestedId) && requestedId > 0 ? requestedId : maxId + 1;
    const slug = String(b.slug || "").trim() || makeSlug(name, newId);

    db.prepare(`
      INSERT INTO products (
        id, name, slug, price, regular_price, on_sale, discount_percent,
        category_slug, category_name, thumbnail, rating, review_count,
        in_stock, origin, default_variant, short_description, description,
        is_bestseller, is_hero
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId, name, slug, Math.round(price), safeRegular, onSale, discountPercent,
      categorySlug, categoryName, thumbnail, 4.9, 0,
      inStock, origin, defaultVariant, shortDescription, description,
      isBestseller, isHero
    );

    const insVar = db.prepare("INSERT INTO product_variants (product_id, label, price, regular_price) VALUES (?, ?, ?, ?)");
    for (const v of variants) {
      const vp = Math.max(1, Math.round(Number(v.price) || price));
      const vr = Math.max(vp, Math.round(Number(v.regular_price) || vp));
      insVar.run(newId, String(v.label || defaultVariant).trim(), vp, vr);
    }

    const insImg = db.prepare("INSERT INTO images (product_id, url, sort_order) VALUES (?, ?, ?)");
    images.forEach((url, idx) => insImg.run(newId, url.trim(), idx));

    db.exec("COMMIT");

    const row = db.prepare("SELECT * FROM products WHERE id = ?").get(newId);
    const variantsStmt = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?");
    const imagesStmt = db.prepare("SELECT url FROM images WHERE product_id = ? ORDER BY sort_order ASC, id ASC");
    const reviewsStmt = db.prepare("SELECT id, author, location, review_date AS date, comment, rating, verified FROM reviews WHERE product_id = ? ORDER BY id ASC");
    res.status(201).json(formatProduct(row, variantsStmt, imagesStmt, reviewsStmt));
  } catch (err) {
    try { db.exec("ROLLBACK"); } catch { /* ignore */ }
    res.status(500).json({ error: err.message || "পণ্য সংরক্ষণ করা যায়নি" });
  }
});

router.put("/:id", requirePermission("products:write"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid product ID" });

  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Product not found" });

  const b = req.body || {};
  const name = String(b.name ?? existing.name).trim();
  const price = Math.round(Number(b.price ?? existing.price));
  const rawRegular = Math.round(Number(b.regular_price ?? existing.regular_price));
  const safeRegular = rawRegular >= price ? rawRegular : price;
  const onSale = safeRegular > price ? 1 : 0;
  const discountPercent = onSale ? Math.round(((safeRegular - price) / safeRegular) * 100) : 0;
  const categorySlug = String(b.category_slug ?? existing.category_slug).trim();
  const categoryName = String(b.category_name ?? existing.category_name).trim();
  const thumbnail = String(b.thumbnail ?? existing.thumbnail).trim();
  const origin = String(b.origin ?? existing.origin).trim();
  const defaultVariant = String(b.default_variant ?? existing.default_variant).trim();
  const shortDescription = String(b.short_description ?? existing.short_description ?? "").trim();
  const description = String(b.description ?? existing.description ?? "").trim();
  const inStock = b.in_stock === undefined ? existing.in_stock : b.in_stock ? 1 : 0;
  const isBestseller = b.is_bestseller === undefined ? existing.is_bestseller : b.is_bestseller ? 1 : 0;
  const isHero = b.is_hero === undefined ? existing.is_hero : b.is_hero ? 1 : 0;

  if (!name || !Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: "সঠিক নাম ও মূল্য দিন।" });
  }

  try {
    db.exec("BEGIN IMMEDIATE");
    db.prepare(`
      UPDATE products SET
        name = ?, price = ?, regular_price = ?, on_sale = ?, discount_percent = ?,
        category_slug = ?, category_name = ?, thumbnail = ?, in_stock = ?,
        origin = ?, default_variant = ?, short_description = ?, description = ?,
        is_bestseller = ?, is_hero = ?
      WHERE id = ?
    `).run(
      name, price, safeRegular, onSale, discountPercent,
      categorySlug, categoryName, thumbnail, inStock,
      origin, defaultVariant, shortDescription, description,
      isBestseller, isHero, id
    );

    if (Array.isArray(b.variants) && b.variants.length > 0) {
      db.prepare("DELETE FROM product_variants WHERE product_id = ?").run(id);
      const insVar = db.prepare("INSERT INTO product_variants (product_id, label, price, regular_price) VALUES (?, ?, ?, ?)");
      for (const v of b.variants) {
        const vp = Math.max(1, Math.round(Number(v.price) || price));
        const vr = Math.max(vp, Math.round(Number(v.regular_price) || vp));
        insVar.run(id, String(v.label || defaultVariant).trim(), vp, vr);
      }
    }

    if (Array.isArray(b.images)) {
      const cleanImgs = b.images.filter((u) => typeof u === "string" && u.trim() !== "");
      if (cleanImgs.length > 0) {
        db.prepare("DELETE FROM images WHERE product_id = ?").run(id);
        const insImg = db.prepare("INSERT INTO images (product_id, url, sort_order) VALUES (?, ?, ?)");
        cleanImgs.forEach((url, idx) => {
          insImg.run(id, url.trim(), idx);
        });
      }
    }

    db.exec("COMMIT");

    const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
    const variantsStmt = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?");
    const imagesStmt = db.prepare("SELECT url FROM images WHERE product_id = ? ORDER BY sort_order ASC, id ASC");
    const reviewsStmt = db.prepare("SELECT id, author, location, review_date AS date, comment, rating, verified FROM reviews WHERE product_id = ? ORDER BY id ASC");
    res.json(formatProduct(row, variantsStmt, imagesStmt, reviewsStmt));
  } catch (err) {
    try { db.exec("ROLLBACK"); } catch { /* ignore */ }
    res.status(500).json({ error: err.message || "পণ্য আপডেট করা যায়নি" });
  }
});

router.patch("/:id", requirePermission("products:write"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid product ID" });
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Product not found" });

  const b = req.body || {};
  const inStock = b.in_stock === undefined ? existing.in_stock : b.in_stock ? 1 : 0;
  const isBestseller = b.is_bestseller === undefined ? existing.is_bestseller : b.is_bestseller ? 1 : 0;
  const isHero = b.is_hero === undefined ? existing.is_hero : b.is_hero ? 1 : 0;

  db.prepare("UPDATE products SET in_stock = ?, is_bestseller = ?, is_hero = ? WHERE id = ?")
    .run(inStock, isBestseller, isHero, id);

  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  const variantsStmt = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?");
  const imagesStmt = db.prepare("SELECT url FROM images WHERE product_id = ? ORDER BY sort_order ASC, id ASC");
  const reviewsStmt = db.prepare("SELECT id, author, location, review_date AS date, comment, rating, verified FROM reviews WHERE product_id = ? ORDER BY id ASC");
  res.json(formatProduct(row, variantsStmt, imagesStmt, reviewsStmt));
});

router.delete("/:id", requirePermission("products:write"), (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid product ID" });
  const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Product not found" });

  const orderRefs = db.prepare("SELECT COUNT(*) AS c FROM order_items WHERE product_id = ?").get(id).c;
  if (orderRefs > 0) {
    return res.status(409).json({
      error: "এই পণ্যটির নামে অর্ডার রয়েছে। ডিলিট করার বদলে 'স্টক আউট' করে রাখুন।",
    });
  }

  db.prepare("DELETE FROM products WHERE id = ?").run(id);
  res.json({ ok: true, id });
});

router.post("/:id/reviews", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "Invalid product ID" });
  }
  const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Product not found" });

  const b = req.body || {};
  const author = String(b.author ?? "").trim();
  const location = String(b.location ?? "ঢাকা").trim().slice(0, 80) || "ঢাকা";
  const comment = String(b.comment ?? "").trim();
  const rating = Math.min(5, Math.max(1, Math.round(Number(b.rating) || 5)));
  const reviewDate = String(b.date ?? "").trim().slice(0, 60) || new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });

  if (!author || author.length > 100) {
    return res.status(400).json({ error: "অনুগ্রহ করে আপনার নাম লিখুন (সর্বোচ্চ ১০০ অক্ষর)।" });
  }
  if (!comment || comment.length > 1000) {
    return res.status(400).json({ error: "অনুগ্রহ করে আপনার মন্তব্য লিখুন (সর্বোচ্চ ১০০০ অক্ষর)।" });
  }

  db.prepare(
    "INSERT INTO reviews (product_id, author, location, review_date, comment, rating, verified) VALUES (?, ?, ?, ?, ?, ?, 1)"
  ).run(id, author, location, reviewDate, comment, rating);

  const stats = db.prepare("SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 4.8) AS avg FROM reviews WHERE product_id = ?").get(id);
  db.prepare("UPDATE products SET review_count = ?, rating = ? WHERE id = ?")
    .run(stats.cnt, Number(stats.avg.toFixed(1)), id);

  res.status(201).json({
    ok: true,
    review: { author, location, date: reviewDate, comment, rating, verified: true },
    rating: Number(stats.avg.toFixed(1)),
    review_count: stats.cnt,
  });
});

router.delete("/:id/reviews/:reviewId", requirePermission("reviews:write"), (req, res) => {
  const id = Number(req.params.id);
  const reviewId = Number(req.params.reviewId);
  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(reviewId) || reviewId <= 0) {
    return res.status(400).json({ error: "Invalid ID" });
  }
  const info = db.prepare("DELETE FROM reviews WHERE id = ? AND product_id = ?").run(reviewId, id);
  if (info.changes === 0) {
    return res.status(404).json({ error: "Review not found" });
  }
  const stats = db.prepare("SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 4.8) AS avg FROM reviews WHERE product_id = ?").get(id);
  db.prepare("UPDATE products SET review_count = ?, rating = ? WHERE id = ?")
    .run(stats.cnt, Number(stats.avg.toFixed(1)), id);
  res.json({ ok: true });
});

export default router;
