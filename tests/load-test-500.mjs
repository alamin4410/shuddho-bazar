import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prodDb = path.resolve(__dirname, "..", "database", "shuddho_bazar.db");
const tmpDb = path.join(os.tmpdir(), `shuddho-load-500-${Date.now()}.db`);
fs.copyFileSync(prodDb, tmpDb);
process.env.DATABASE_PATH = tmpDb;

const { app } = await import("../apps/api/src/server.js");
const { db } = await import("../apps/api/src/db/database.js");

const agent = new http.Agent({ keepAlive: true, maxSockets: 150 });

function httpJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: options.method || "GET",
        headers: options.headers || {},
        agent,
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          let data = {};
          try {
            data = JSON.parse(raw);
          } catch {
            data = {};
          }
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            data,
          });
        });
      },
    );
    req.on("error", reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Math.round(sorted[idx]);
}

async function runConcurrentBatch(name, count, fn) {
  const t0 = performance.now();
  const latencies = [];
  let ok = 0;
  let fail = 0;
  const errors = new Map();
  const results = await Promise.all(
    Array.from({ length: count }, async (_, i) => {
      const s = performance.now();
      try {
        const r = await fn(i);
        latencies.push(performance.now() - s);
        if (r.ok) ok++;
        else {
          fail++;
          const key = `${r.status}: ${r.err || "error"}`;
          errors.set(key, (errors.get(key) || 0) + 1);
        }
        return r;
      } catch (e) {
        latencies.push(performance.now() - s);
        fail++;
        const key = e?.message || "fetch_error";
        errors.set(key, (errors.get(key) || 0) + 1);
        return { ok: false };
      }
    }),
  );
  const totalMs = Math.round(performance.now() - t0);
  latencies.sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      phase: name,
      concurrency: count,
      ok,
      fail,
      totalMs,
      p50Ms: percentile(latencies, 50),
      p95Ms: percentile(latencies, 95),
      maxMs: percentile(latencies, 100),
      errors: Object.fromEntries(errors),
    }),
  );
  return { ok, fail, results };
}

const server = await new Promise((resolve) => {
  const s = app.listen({ port: 0, host: "127.0.0.1", backlog: 2048 }, () => resolve(s));
});

try {
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const beforeOrders = db.prepare("SELECT COUNT(*) AS c FROM orders").get().c;
  const beforeReviews = db.prepare("SELECT COUNT(*) AS c FROM reviews WHERE product_id = 1271").get().c;
  const beforeMessages = db.prepare("SELECT COUNT(*) AS c FROM contact_messages").get().c;

  // Phase 1: 500 concurrent reads
  await runConcurrentBatch("500_concurrent_reads", 500, async (i) => {
    const ep = i % 3 === 0 ? "/api/products" : i % 3 === 1 ? "/api/admin/categories" : "/api/admin/settings";
    const res = await httpJson(`${baseUrl}${ep}`);
    return { ok: res.ok, status: res.status };
  });

  // Phase 2: 500 concurrent orders
  const orderBatch = await runConcurrentBatch("500_concurrent_orders", 500, async (i) => {
    const phone = `017${String(10000000 + i).slice(0, 8)}`;
    const res = await httpJson(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: 1271, variantLabel: "৫০০ গ্রাম", quantity: 1 }],
        coupon: i % 2 === 0 ? "SHUDDHO10" : "FREEDEL",
        customer: {
          name: `লোড টেস্ট কাস্টমার ${i}`,
          phone,
          email: `load${i}@example.com`,
          address: `বাড়ি ${i}, ধানমন্ডি, ঢাকা`,
          area: i % 2 === 0 ? "dhaka" : "outside",
          paymentMethod: "cod",
        },
      }),
    });
    return { ok: res.status === 201, status: res.status, id: res.data?.id, err: res.data?.error };
  });

  const orderIds = new Set(orderBatch.results.map((r) => r?.id).filter(Boolean));

  // Phase 3: 500 concurrent reviews
  await runConcurrentBatch("500_concurrent_reviews", 500, async (i) => {
    const res = await httpJson(`${baseUrl}/api/products/1271/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        author: `রিভিউয়ার ${i}`,
        location: "ঢাকা",
        rating: (i % 5) + 1,
        comment: `অসাধারণ পণ্য এবং দ্রুত ডেলিভারি #${i}`,
      }),
    });
    return { ok: res.status === 201, status: res.status, err: res.data?.error };
  });

  // Phase 4: 500 concurrent contact messages
  await runConcurrentBatch("500_concurrent_contact", 500, async (i) => {
    const phone = `018${String(10000000 + i).slice(0, 8)}`;
    const res = await httpJson(`${baseUrl}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `ভিজিটর ${i}`,
        phone,
        subject: "লোড টেস্ট জিজ্ঞাসা",
        message: `৫০০ কাস্টমার ট্রাফিক টেস্ট বার্তা #${i}`,
      }),
    });
    return { ok: res.status === 201, status: res.status, err: res.data?.error };
  });

  const afterOrders = db.prepare("SELECT COUNT(*) AS c FROM orders").get().c;
  const afterReviews = db.prepare("SELECT COUNT(*) AS c FROM reviews WHERE product_id = 1271").get().c;
  const afterMessages = db.prepare("SELECT COUNT(*) AS c FROM contact_messages").get().c;

  console.log(
    JSON.stringify({
      integrity: {
        ordersCreated: afterOrders - beforeOrders,
        uniqueOrderIds: orderIds.size,
        reviewsCreated: afterReviews - beforeReviews,
        messagesCreated: afterMessages - beforeMessages,
      },
    }),
  );
} finally {
  agent.destroy();
  server.close();
  try { fs.unlinkSync(tmpDb); } catch { /* ignore */ }
  try { fs.unlinkSync(`${tmpDb}-wal`); } catch { /* ignore */ }
  try { fs.unlinkSync(`${tmpDb}-shm`); } catch { /* ignore */ }
}
