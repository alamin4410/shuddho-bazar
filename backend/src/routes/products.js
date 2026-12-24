import { Router } from "express";
import { db } from "../db/database.js";

const router = Router();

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

  const variantsStmt = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?");
  const result = rows.map((r) => ({
    ...r,
    on_sale: Boolean(r.on_sale),
    in_stock: Boolean(r.in_stock),
    variants: variantsStmt.all(r.id),
  }));

  res.json({ count: result.length, products: result });
});

router.get("/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: "Product not found" });

  const variants = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?").all(row.id);
  res.json({
    ...row,
    on_sale: Boolean(row.on_sale),
    in_stock: Boolean(row.in_stock),
    variants,
  });
});

export default router;
