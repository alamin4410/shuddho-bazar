import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import express from "express";
import cors from "cors";
import { loadEnvFiles } from "./utils/env.js";
import { db } from "./db/database.js";
import productsRouter from "./routes/products.js";
import ordersRouter from "./routes/orders.js";
import contactRouter from "./routes/contact.js";
import adminRouter from "./routes/admin.js";

loadEnvFiles();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, "..", "..", "..", "apps", "web", "public", "uploads");

export const app = express();
const PORT = Number(process.env.PORT) || 5050;

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: "6mb" }));
app.use("/uploads", express.static(uploadsDir));

app.get("/api/health", (_req, res) => {
  const row = db.prepare("SELECT COUNT(*) AS productCount FROM products").get();
  res.json({ status: "ok", brand: "শুদ্ধ বাজার", products: row.productCount });
});

app.post("/api/coupons/validate", (req, res) => {
  const code = String(req.body?.code || "").trim().toUpperCase();
  if (!code) {
    return res.status(400).json({ ok: false, message: "অনুগ্রহ করে কুপন কোড লিখুন।" });
  }
  const coupon = db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").get(code);
  if (!coupon) {
    return res.status(404).json({ ok: false, message: "সঠিক কুপন কোড দিন" });
  }
  res.json({ ok: true, coupon });
});

app.use("/api/products", productsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/contact", contactRouter);
app.use("/api/admin", adminRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Global JSON error handler
app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }
  const status = Number(err?.status) || 500;
  const message = status < 500 && err?.message ? err.message : "Internal server error";
  res.status(status).json({ error: message });
});

const isDirectEntry =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isDirectEntry) {
  app.listen({ port: PORT, backlog: 2048 }, () => {
    console.log(`Shuddho Bazar API running at http://localhost:${PORT}`);
  });
}
