import { Router } from "express";
import { db, getAllSiteSettings } from "../db/database.js";
import { requirePermission, resolveAdminUser } from "../middleware/adminAuth.js";
import { hasPermission } from "../utils/rbac.js";
import { isValidBdPhone, isValidEmail, normalizeBdPhone } from "../utils/validation.js";

const router = Router();

const VALID_PAYMENT_METHODS = new Set(["cod", "bkash", "nagad", "card"]);
const VALID_DELIVERY_AREAS = new Set(["dhaka", "outside"]);

function formatOrderRow(order, items) {
  let timeline = [];
  if (order.timeline) {
    try {
      const parsed = JSON.parse(order.timeline);
      if (Array.isArray(parsed)) timeline = parsed;
    } catch {
      timeline = [];
    }
  }
  return {
    id: order.id,
    date: order.order_date,
    order_date: order.order_date,
    status: order.status,
    subtotal: order.subtotal,
    discount: order.discount,
    shipping: order.shipping,
    total: order.total,
    coupon: order.coupon,
    courier: order.courier || "Steadfast Express",
    trackingCode: order.tracking_code || `SF-${order.id}`,
    estimatedDelivery: order.estimated_delivery || "",
    timeline,
    customer: {
      name: order.customer_name,
      phone: order.customer_phone,
      email: order.customer_email || undefined,
      address: order.customer_address,
      division: order.division || undefined,
      district: order.district || undefined,
      upazila: order.upazila || undefined,
      union: order.union_name || undefined,
      area: order.delivery_area,
      paymentMethod: order.payment_method,
      paymentNumber: order.payment_number || undefined,
      paymentTrxId: order.payment_trx_id || undefined,
      note: order.note || undefined,
    },
    items: items.map((it) => ({
      productId: it.product_id,
      name: it.name,
      variantLabel: it.variant_label,
      quantity: it.quantity,
      unitPrice: it.unit_price,
      thumbnail: it.thumbnail || "",
    })),
    created_at: order.created_at,
  };
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

router.get("/", requirePermission("orders:read"), (_req, res) => {
  const orders = db.prepare("SELECT * FROM orders ORDER BY created_at DESC, id DESC").all();
  const itemsByOrder = new Map();
  for (const it of db.prepare("SELECT * FROM order_items").all()) {
    let list = itemsByOrder.get(it.order_id);
    if (!list) { list = []; itemsByOrder.set(it.order_id, list); }
    list.push(it);
  }
  res.json(orders.map((o) => formatOrderRow(o, itemsByOrder.get(o.id) || [])));
});

router.get("/:id", (req, res) => {
  const adminUser = resolveAdminUser(req);
  const canReadOrders = hasPermission(adminUser, "orders:read");
  const queryPhone = req.query?.phone ? String(req.query.phone) : "";
  if (!canReadOrders && !queryPhone.trim()) {
    return res.status(401).json({ error: "Phone verification required" });
  }

  const order = db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").get(req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found" });

  if (!canReadOrders && normalizeBdPhone(queryPhone) !== normalizeBdPhone(order.customer_phone)) {
    return res.status(403).json({ error: "Phone number does not match this order" });
  }

  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(order.id);
  res.json(formatOrderRow(order, items));
});

router.post("/", (req, res, next) => {
  const { items, coupon, customer } = req.body || {};

  if (!customer || typeof customer !== "object") {
    return res.status(400).json({ error: "Customer details are required" });
  }

  const customerName = String(customer.name ?? "").trim();
  const rawPhone = String(customer.phone ?? "").trim();
  const customerPhone = normalizeBdPhone(rawPhone);
  const customerEmail = String(customer.email ?? "").trim();
  const customerAddress = String(customer.address ?? "").trim();
  const division = String(customer.division ?? "").trim();
  const district = String(customer.district ?? "").trim();
  const upazila = String(customer.upazila ?? "").trim();
  const unionName = String(customer.union ?? "").trim();
  const deliveryArea = customer.area === undefined ? "dhaka" : String(customer.area).trim();
  const paymentMethod = customer.paymentMethod === undefined ? "cod" : String(customer.paymentMethod).trim();
  const paymentNumber = String(customer.paymentNumber ?? "").trim();
  const paymentTrxId = String(customer.paymentTrxId ?? "").trim();
  const customerNote = String(customer.note ?? "").trim();

  if (!customerName || customerName.length > 120) {
    return res.status(400).json({ error: "Valid customer name is required" });
  }
  if (!isValidBdPhone(customerPhone)) {
    return res.status(400).json({ error: "Valid Bangladeshi mobile number (01XXXXXXXXX) is required" });
  }
  if (customerEmail && (customerEmail.length > 160 || !isValidEmail(customerEmail))) {
    return res.status(400).json({ error: "Invalid email address" });
  }
  if (!customerAddress || customerAddress.length > 500) {
    return res.status(400).json({ error: "Valid delivery address is required" });
  }
  if (division.length > 100 || district.length > 100 || upazila.length > 100 || unionName.length > 100) {
    return res.status(400).json({ error: "Location field exceeds maximum length (100 characters)" });
  }
  if (customerNote.length > 500) {
    return res.status(400).json({ error: "Order note must be 500 characters or fewer" });
  }
  if (!VALID_DELIVERY_AREAS.has(deliveryArea)) {
    return res.status(400).json({ error: "Invalid delivery area" });
  }
  if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
    return res.status(400).json({ error: "Invalid payment method" });
  }
  if (paymentMethod !== "cod") {
    if (paymentMethod === "card") {
      if (paymentNumber.length < 4 || paymentNumber.length > 64) {
        return res.status(400).json({ error: "Valid payment reference (4-64 characters) is required" });
      }
    } else if (!isValidBdPhone(paymentNumber)) {
      return res.status(400).json({ error: "Valid payment mobile number is required" });
    }
    if (paymentTrxId.length < 6 || paymentTrxId.length > 64) {
      return res.status(400).json({ error: "Transaction ID must be between 6 and 64 characters" });
    }
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Order must contain at least one item" });
  }

  let startedTx = false;
  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        db.exec("BEGIN IMMEDIATE");
        startedTx = true;
        break;
      } catch (txErr) {
        if (String(txErr?.message || "").includes("locked") && attempt < 7) {
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 + attempt * 20);
          continue;
        }
        throw txErr;
      }
    }

    const getProductStmt = db.prepare("SELECT * FROM products WHERE id = ?");
    const getVariantsStmt = db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?");

    let subtotal = 0;
    const canonicalItems = [];

    for (const rawItem of items) {
      const productId = Number(rawItem?.productId);
      const qty = Number(rawItem?.quantity);

      if (!Number.isInteger(productId) || productId <= 0) {
        throw new HttpError(400, "Invalid product ID in order items");
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
        throw new HttpError(400, "Item quantity must be a positive integer");
      }

      const product = getProductStmt.get(productId);
      if (!product) {
        throw new HttpError(400, `Product ${productId} does not exist`);
      }
      if (product.in_stock !== 1) {
        throw new HttpError(400, `Product "${product.name}" is out of stock`);
      }

      const variants = getVariantsStmt.all(productId);
      const requestedVariant = String(rawItem?.variantLabel ?? "").trim();
      let resolvedVariant = requestedVariant || product.default_variant;
      let unitPrice = product.price;

      if (variants.length > 0) {
        const matched = variants.find((v) => v.label === resolvedVariant);
        if (matched) {
          unitPrice = matched.price;
        } else if (requestedVariant && requestedVariant !== product.default_variant) {
          throw new HttpError(400, `Invalid variant "${requestedVariant}" for product ${product.name}`);
        } else {
          const defVar = variants.find((v) => v.label === product.default_variant);
          if (defVar) unitPrice = defVar.price;
          resolvedVariant = product.default_variant;
        }
      }

      subtotal += unitPrice * qty;
      canonicalItems.push({
        productId,
        name: product.name,
        variantLabel: resolvedVariant,
        quantity: qty,
        unitPrice,
        thumbnail: product.thumbnail || "",
      });
    }

    let appliedCoupon = null;
    let couponRow = null;
    let discount = 0;

    if (coupon !== undefined && coupon !== null && String(coupon).trim() !== "") {
      const code = String(coupon).trim().toUpperCase();
      couponRow = db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").get(code);
      if (!couponRow) {
        throw new HttpError(400, "Invalid or inactive coupon code");
      }
      appliedCoupon = couponRow.code;
      if (couponRow.type === "percent") {
        const pct = Math.min(100, Math.max(0, Number(couponRow.value) || 0));
        discount = Math.round(subtotal * (pct / 100));
      }
    }

    const deliverySettings = getAllSiteSettings().delivery || {};
    const insideFee = Number(deliverySettings.insideDhakaFee ?? 60);
    const outsideFee = Number(deliverySettings.outsideDhakaFee ?? 120);
    const freeThreshold = Number(deliverySettings.freeShippingThreshold ?? 1500);
    const netSubtotal = Math.max(0, subtotal - discount);
    const shipping =
      couponRow?.type === "free_shipping" || netSubtotal >= freeThreshold
        ? 0
        : deliveryArea === "outside"
          ? outsideFee
          : insideFee;
    const total = Math.max(0, netSubtotal + shipping);

    // Sequential ORD-xxxx generation serialized under BEGIN IMMEDIATE
    const maxRow = db
      .prepare("SELECT MAX(CAST(SUBSTR(id, 5) AS INTEGER)) AS maxId FROM orders WHERE id GLOB 'ORD-[0-9]*'")
      .get();
    const maxNum = Math.max(1042, Number(maxRow?.maxId) || 1042);
    const nextNum = maxNum + 1;
    const orderId = `ORD-${nextNum}`;

    const dateText = new Date().toLocaleDateString("bn-BD", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const nowTime = new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" });
    const courier = "Steadfast Express";
    const trackingCode = `SF-BD-${894200 + nextNum}`;
    const estimatedDelivery =
      deliveryArea === "dhaka" ? "২৪–৪৮ ঘণ্টা (ঢাকার ভেতরে)" : "২–৪ কর্মদিবস (ঢাকার বাইরে)";
    const timeline = [
      {
        step: "অর্ডার গৃহীত",
        time: `${dateText}, ${nowTime}`,
        detail: "আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে",
        done: true,
      },
      {
        step: "প্রস্তুত হচ্ছে",
        time: "চলমান",
        detail: "মান যাচাই ও নিরাপদ প্যাকেজিং প্রক্রিয়াধীন",
        done: false,
      },
      {
        step: "কুরিয়ারে হস্তান্তর",
        time: "অপেক্ষমান",
        detail: "Steadfast Express-এ হস্তান্তরের জন্য প্রস্তুত",
        done: false,
      },
      {
        step: "ডেলিভারি সম্পন্ন",
        time: "অপেক্ষমান",
        detail: "আপনার ঠিকানায় পৌঁছে দেওয়া হবে",
        done: false,
      },
    ];

    db.prepare(`
      INSERT INTO orders (
        id, order_date, status, subtotal, discount, shipping, total, coupon,
        customer_name, customer_phone, customer_email, customer_address,
        division, district, upazila, union_name,
        delivery_area, payment_method, payment_number, payment_trx_id,
        courier, tracking_code, estimated_delivery, timeline, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderId,
      dateText,
      "প্রক্রিয়াধীন",
      subtotal,
      discount,
      shipping,
      total,
      appliedCoupon,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      division,
      district,
      upazila,
      unionName,
      deliveryArea,
      paymentMethod,
      paymentMethod !== "cod"
        ? paymentMethod === "card"
          ? paymentNumber
          : normalizeBdPhone(paymentNumber)
        : "",
      paymentMethod !== "cod" ? paymentTrxId : "",
      courier,
      trackingCode,
      estimatedDelivery,
      JSON.stringify(timeline),
      customerNote
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of canonicalItems) {
      insertItem.run(
        orderId,
        item.productId,
        item.name,
        item.variantLabel,
        item.quantity,
        item.unitPrice,
        item.thumbnail
      );
    }

    db.exec("COMMIT");
    startedTx = false;

    const savedOrder = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
    const savedItems = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId);

    res.status(201).json({
      ok: true,
      id: orderId,
      order: formatOrderRow(savedOrder, savedItems),
    });
  } catch (err) {
    if (startedTx) {
      try {
        db.exec("ROLLBACK");
      } catch {
        // ignore rollback error
      }
    }
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    return next(err);
  }
});

router.patch("/:id", requirePermission("orders:write"), (req, res) => {
  const order = db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").get(req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found" });

  const b = req.body || {};
  const validStatuses = new Set(["প্রক্রিয়াধীন", "পাঠানো হয়েছে", "ডেলিভারি সম্পন্ন", "বাতিল"]);
  const nextStatus = b.status && validStatuses.has(b.status) ? b.status : order.status;
  const nextCourier = b.courier !== undefined ? String(b.courier).trim().slice(0, 80) : order.courier;
  const nextTracking = b.trackingCode !== undefined ? String(b.trackingCode).trim().slice(0, 80) : order.tracking_code;
  const nextEta = b.estimatedDelivery !== undefined ? String(b.estimatedDelivery).trim().slice(0, 100) : order.estimated_delivery;

  const nowTime = new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" });
  const dateText = order.order_date;
  let timeline = [];
  try {
    timeline = JSON.parse(order.timeline || "[]");
  } catch {
    timeline = [];
  }
  if (!Array.isArray(timeline) || timeline.length < 4) {
    timeline = [
      { step: "অর্ডার গৃহীত", time: dateText, detail: "আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে", done: true },
      { step: "প্রস্তুত হচ্ছে", time: "চলমান", detail: "মান যাচাই ও নিরাপদ প্যাকেজিং প্রক্রিয়াধীন", done: false },
      { step: "কুরিয়ারে হস্তান্তর", time: "অপেক্ষমান", detail: `${nextCourier || "Steadfast Express"}-এ হস্তান্তরের জন্য প্রস্তুত`, done: false },
      { step: "ডেলিভারি সম্পন্ন", time: "অপেক্ষমান", detail: "আপনার ঠিকানায় পৌঁছে দেওয়া হবে", done: false },
    ];
  }
  if (nextStatus === "পাঠানো হয়েছে") {
    timeline[0].done = true;
    timeline[1].done = true;
    timeline[1].time = timeline[1].time === "চলমান" ? `${dateText}, ${nowTime}` : timeline[1].time;
    timeline[2].done = true;
    timeline[2].time = `${dateText}, ${nowTime}`;
    timeline[2].detail = `${nextCourier || "Steadfast Express"}-এ হস্তান্তর করা হয়েছে`;
  } else if (nextStatus === "ডেলিভারি সম্পন্ন") {
    timeline.forEach((t) => {
      t.done = true;
      if (t.time === "অপেক্ষমান" || t.time === "চলমান") t.time = `${dateText}, ${nowTime}`;
    });
  }

  db.prepare(
    "UPDATE orders SET status = ?, courier = ?, tracking_code = ?, estimated_delivery = ?, timeline = ? WHERE id = ?"
  ).run(nextStatus, nextCourier, nextTracking, nextEta, JSON.stringify(timeline), order.id);

  const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(order.id);
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(order.id);
  res.json(formatOrderRow(updated, items));
});

router.patch("/:id/cancel", (req, res) => {
  const adminUser = resolveAdminUser(req);
  const canWriteOrders = hasPermission(adminUser, "orders:write");
  const phone = req.body?.phone ? String(req.body.phone) : req.query?.phone ? String(req.query.phone) : "";

  if (!canWriteOrders && !phone.trim()) {
    return res.status(401).json({ error: "Phone verification required" });
  }

  const order = db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").get(req.params.id);
  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  if (!canWriteOrders && normalizeBdPhone(phone) !== normalizeBdPhone(order.customer_phone)) {
    return res.status(403).json({ error: "Phone number does not match this order" });
  }

  if (order.status !== "প্রক্রিয়াধীন") {
    return res.status(409).json({ error: "শুধুমাত্র প্রক্রিয়াধীন অর্ডার বাতিল করা যাবে" });
  }

  db.prepare("UPDATE orders SET status = ? WHERE id = ?").run("বাতিল", order.id);
  res.json({ ok: true, id: order.id, status: "বাতিল" });
});

export default router;
