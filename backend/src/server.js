import express from "express";
import cors from "cors";
import { db } from "./db/database.js";
import productsRouter from "./routes/products.js";
import ordersRouter from "./routes/orders.js";
import contactRouter from "./routes/contact.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json());

app.get("/api/health", (_req, res) => {
  const row = db.prepare("SELECT COUNT(*) AS productCount FROM products").get();
  res.json({ status: "ok", brand: "শুদ্ধ বাজার", products: row.productCount });
});

app.post("/api/coupons/validate", (req, res) => {
  const code = String(req.body?.code || "").trim().toUpperCase();
  const coupon = db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").get(code);
  if (!coupon) return res.status(404).json({ ok: false, message: "সঠিক কুপন কোড দিন" });
  res.json({ ok: true, coupon });
});

app.use("/api/products", productsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/contact", contactRouter);

app.listen(PORT, () => {
  console.log(`Shuddho Bazar API running at http://localhost:${PORT}`);
});
