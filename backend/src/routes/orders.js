import { Router } from "express";
import { db } from "../db/database.js";

const router = Router();

router.get("/", (_req, res) => {
  const orders = db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
  const itemsStmt = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  res.json(
    orders.map((o) => ({
      ...o,
      items: itemsStmt.all(o.id),
    }))
  );
});

router.get("/:id", (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").get(req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found" });
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(order.id);
  res.json({ ...order, items });
});

router.post("/", (req, res) => {
  const { id, order_date, items, subtotal, discount, shipping, total, coupon, customer } = req.body || {};
  if (!customer?.name || !customer?.phone || !customer?.address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Invalid order payload" });
  }

  const orderId = id || `ORD-${Math.floor(1050 + Math.random() * 8900)}`;
  const dateText = order_date || new Date().toLocaleDateString("bn-BD");

  db.prepare(`
    INSERT INTO orders (
      id, order_date, status, subtotal, discount, shipping, total, coupon,
      customer_name, customer_phone, customer_email, customer_address,
      division, district, upazila, union_name,
      delivery_area, payment_method, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    dateText,
    "প্রক্রিয়াধীন",
    Number(subtotal) || 0,
    Number(discount) || 0,
    Number(shipping) || 0,
    Number(total) || 0,
    coupon || null,
    customer.name,
    customer.phone,
    customer.email || "",
    customer.address,
    customer.division || "",
    customer.district || "",
    customer.upazila || "",
    customer.union || "",
    customer.area === "outside" ? "outside" : "dhaka",
    customer.paymentMethod || "cod",
    customer.note || ""
  );

  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of items) {
    insertItem.run(
      orderId,
      Number(item.productId),
      item.name,
      item.variantLabel || "",
      Number(item.quantity) || 1,
      Number(item.unitPrice) || 0,
      item.thumbnail || ""
    );
  }

  res.status(201).json({ ok: true, id: orderId });
});

export default router;
