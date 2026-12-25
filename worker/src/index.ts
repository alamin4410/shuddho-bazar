interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ADMIN_API_KEY?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_TOKEN_SECRET?: string;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function normalizeBdPhone(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.startsWith("880") && digits.length === 13) return `0${digits.slice(3)}`;
  if (digits.startsWith("00880") && digits.length === 15) return `0${digits.slice(5)}`;
  if (digits.length === 10 && digits.startsWith("1")) return `0${digits}`;
  return digits;
}

function isValidBdPhone(raw: unknown): boolean {
  return /^01[3-9]\d{8}$/.test(normalizeBdPhone(raw));
}

function isValidEmail(raw: unknown): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(raw ?? "").trim());
}

function getAdminKey(env: Env): string {
  return env.ADMIN_API_KEY || "shuddho-admin-dev";
}

function getAdminPassword(env: Env): string {
  return env.ADMIN_PASSWORD || getAdminKey(env);
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function issueToken(env: Env): Promise<{ token: string; expiresAt: number }> {
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const encoded = btoa(JSON.stringify({ role: "admin", exp: expiresAt }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const sig = await hmacSign(env.ADMIN_TOKEN_SECRET || getAdminKey(env), encoded);
  return { token: `${encoded}.${sig}`, expiresAt };
}

async function isAdmin(req: Request, env: Env): Promise<boolean> {
  const keyHeader = req.headers.get("X-Admin-Key");
  if (keyHeader && keyHeader === getAdminKey(env)) return true;
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return false;
  const parts = auth.slice(7).trim().split(".");
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expected = await hmacSign(env.ADMIN_TOKEN_SECRET || getAdminKey(env), encoded);
  if (sig !== expected) return false;
  try {
    const pad = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(pad));
    return payload?.role === "admin" && Number(payload?.exp) > Date.now();
  } catch {
    return false;
  }
}

const DEFAULT_SETTINGS = {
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
    productIds: [1058, 38, 62, 106, 1271, 132],
    bannerImage: "/images/hero-honey-ghee.webp",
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
    image: "/images/hd/honey-1.jpg",
  },
  delivery: {
    insideDhakaFee: 60,
    outsideDhakaFee: 120,
    freeShippingThreshold: 1500,
    bkashNumber: "01712-345678",
    nagadNumber: "01712-345678",
  },
  about: {
    heading: "প্রান্তিক খামারিদের পরিশ্রম ও খাঁটি স্বাদের সেতুবন্ধন",
    subheading: "বাংলার প্রান্তিক খামারিদের কাছ থেকে সরাসরি আপনার রান্নাঘরে খাঁটি খাদ্যপণ্য।",
    storyTitle: "কেন শুদ্ধ বাজার?",
    storyParagraph1: "শুদ্ধ বাজারের যাত্রা শুরু হয়েছে একটি সহজ বিশ্বাস থেকে — প্রতিটি পরিবারের পাতে নিরাপদ ও ভেজালমুক্ত খাবার পৌঁছে দেওয়া।",
    storyParagraph2: "সিরাজগঞ্জ ও পাবনার গাওয়া ঘি, সুন্দরবনের মধু, রাজশাহীর সরিষার তেল এবং সিলেটের চা আমাদের প্রতিটি পণ্যে প্রকৃতির আসল ঘ্রাণ ধরে রাখে।",
  },
};

async function getSettings(db: D1Database) {
  const { results } = await db.prepare("SELECT key, value_json FROM site_settings").all<{ key: string; value_json: string }>();
  const merged: any = structuredClone(DEFAULT_SETTINGS);
  for (const r of results || []) {
    try {
      merged[r.key] = JSON.parse(r.value_json);
    } catch {
      // ignore
    }
  }
  return merged;
}

function formatOrder(o: any, items: any[]) {
  let timeline: any[] = [];
  try {
    timeline = JSON.parse(o.timeline || "[]");
  } catch {
    timeline = [];
  }
  return {
    id: o.id,
    date: o.order_date,
    order_date: o.order_date,
    status: o.status,
    subtotal: o.subtotal,
    discount: o.discount,
    shipping: o.shipping,
    total: o.total,
    coupon: o.coupon,
    courier: o.courier || "Steadfast Express",
    trackingCode: o.tracking_code || `SF-${o.id}`,
    estimatedDelivery: o.estimated_delivery || "",
    timeline,
    customer: {
      name: o.customer_name,
      phone: o.customer_phone,
      email: o.customer_email || undefined,
      address: o.customer_address,
      division: o.division || undefined,
      district: o.district || undefined,
      upazila: o.upazila || undefined,
      union: o.union_name || undefined,
      area: o.delivery_area,
      paymentMethod: o.payment_method,
      paymentNumber: o.payment_number || undefined,
      paymentTrxId: o.payment_trx_id || undefined,
      note: o.note || undefined,
    },
    items: items.map((it) => ({
      productId: it.product_id,
      name: it.name,
      variantLabel: it.variant_label,
      quantity: it.quantity,
      unitPrice: it.unit_price,
      thumbnail: it.thumbnail || "",
    })),
    created_at: o.created_at,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (!pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    const db = env.DB;

    try {
      // Health
      if (pathname === "/api/health" && method === "GET") {
        const row = await db.prepare("SELECT COUNT(*) AS productCount FROM products").first<{ productCount: number }>();
        return json({ status: "ok", brand: "শুদ্ধ বাজার", products: row?.productCount || 0 });
      }

      // Coupons validate
      if (pathname === "/api/coupons/validate" && method === "POST") {
        const body: any = await request.json().catch(() => ({}));
        const code = String(body?.code || "").trim().toUpperCase();
        if (!code) return json({ ok: false, message: "অনুগ্রহ করে কুপন কোড লিখুন।" }, 400);
        const coupon = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(code).first();
        if (!coupon) return json({ ok: false, message: "সঠিক কুপন কোড দিন" }, 404);
        return json({ ok: true, coupon });
      }

      // Products list
      if (pathname === "/api/products" && method === "GET") {
        const category = url.searchParams.get("category");
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();
        const { results: rows } = await db.prepare("SELECT * FROM products ORDER BY id DESC").all<any>();
        const { results: allVars } = await db.prepare("SELECT product_id, label, price, regular_price FROM product_variants").all<any>();
        const { results: allImgs } = await db.prepare("SELECT product_id, url FROM images ORDER BY sort_order ASC, id ASC").all<any>();
        const { results: allRevs } = await db.prepare("SELECT id, product_id, author, location, review_date AS date, comment, rating, verified FROM reviews ORDER BY id ASC").all<any>();

        let filtered = rows || [];
        if (category && category !== "all") filtered = filtered.filter((r) => r.category_slug === category);
        if (q) filtered = filtered.filter((r) => `${r.name} ${r.origin} ${r.category_name} ${r.category_slug}`.toLowerCase().includes(q));

        const products = filtered.map((r) => ({
          ...r,
          on_sale: Boolean(r.on_sale),
          in_stock: Boolean(r.in_stock),
          is_bestseller: Boolean(r.is_bestseller),
          is_hero: Boolean(r.is_hero),
          categories: r.category_name ? [r.category_name] : [],
          category_slugs: r.category_slug ? [r.category_slug] : [],
          variants: (allVars || []).filter((v) => v.product_id === r.id).map(({ label, price, regular_price }) => ({ label, price, regular_price })),
          images: (allImgs || []).filter((im) => im.product_id === r.id).map((im) => im.url),
          reviews: (allRevs || []).filter((rv) => rv.product_id === r.id).map((rv) => ({ ...rv, verified: Boolean(rv.verified) })),
        }));
        return json({ count: products.length, products });
      }

      // Create product
      if (pathname === "/api/products" && method === "POST") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const b: any = await request.json().catch(() => ({}));
        const name = String(b.name ?? "").trim();
        const price = Math.round(Number(b.price));
        if (!name || !Number.isFinite(price) || price <= 0) return json({ error: "সঠিক নাম ও মূল্য দিন।" }, 400);
        const reg = Math.max(price, Math.round(Number(b.regular_price ?? price) || price));
        const onSale = reg > price ? 1 : 0;
        const disc = onSale ? Math.round(((reg - price) / reg) * 100) : 0;
        const maxRow = await db.prepare("SELECT COALESCE(MAX(id), 1300) AS m FROM products").first<{ m: number }>();
        const newId = Number(b.id) > 0 ? Number(b.id) : (maxRow?.m || 1300) + 1;
        const catSlug = String(b.category_slug || "wellness").trim();
        const catName = String(b.category_name || catSlug).trim();
        const thumb = String(b.thumbnail || "/images/hd/ghee-hd-1.jpg").trim();
        const defVar = String(b.default_variant || "৫০০ গ্রাম").trim();

        await db.prepare(
          `INSERT INTO products (id, name, slug, price, regular_price, on_sale, discount_percent, category_slug, category_name, thumbnail, rating, review_count, in_stock, origin, default_variant, short_description, description, is_bestseller, is_hero)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.9, 0, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            newId, name, `product-${newId}`, price, reg, onSale, disc, catSlug, catName, thumb,
            b.in_stock === false ? 0 : 1, String(b.origin || "বাংলাদেশ"), defVar,
            String(b.short_description || ""), String(b.description || ""),
            b.is_bestseller ? 1 : 0, b.is_hero ? 1 : 0,
          )
          .run();

        const variants = Array.isArray(b.variants) && b.variants.length > 0 ? b.variants : [{ label: defVar, price, regular_price: reg }];
        for (const v of variants) {
          const vp = Math.max(1, Math.round(Number(v.price) || price));
          await db.prepare("INSERT INTO product_variants (product_id, label, price, regular_price) VALUES (?, ?, ?, ?)")
            .bind(newId, String(v.label || defVar), vp, Math.max(vp, Math.round(Number(v.regular_price) || vp)))
            .run();
        }
        const images = Array.isArray(b.images) && b.images.length > 0 ? b.images : [thumb];
        for (let i = 0; i < images.length; i++) {
          await db.prepare("INSERT INTO images (product_id, url, sort_order) VALUES (?, ?, ?)").bind(newId, String(images[i]), i).run();
        }
        return json({ ok: true, id: newId }, 201);
      }

      // Product reviews POST (public)
      const revPostMatch = pathname.match(/^\/api\/products\/(\d+)\/reviews$/);
      if (revPostMatch && method === "POST") {
        const pid = Number(revPostMatch[1]);
        const b: any = await request.json().catch(() => ({}));
        const author = String(b.author ?? "").trim();
        const location = String(b.location ?? "ঢাকা").trim().slice(0, 80) || "ঢাকা";
        const comment = String(b.comment ?? "").trim();
        const rating = Math.min(5, Math.max(1, Math.round(Number(b.rating) || 5)));
        if (!author || !comment) return json({ error: "নাম ও মন্তব্য আবশ্যক।" }, 400);
        const date = new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
        await db.prepare("INSERT INTO reviews (product_id, author, location, review_date, comment, rating, verified) VALUES (?, ?, ?, ?, ?, ?, 1)")
          .bind(pid, author, location, date, comment, rating).run();
        const stats = await db.prepare("SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 4.8) AS avg FROM reviews WHERE product_id = ?").bind(pid).first<{ cnt: number; avg: number }>();
        await db.prepare("UPDATE products SET review_count = ?, rating = ? WHERE id = ?").bind(stats?.cnt || 1, Number((stats?.avg || 5).toFixed(1)), pid).run();
        return json({ ok: true }, 201);
      }

      // Product review DELETE (admin)
      const revDelMatch = pathname.match(/^\/api\/products\/(\d+)\/reviews\/(\d+)$/);
      if (revDelMatch && method === "DELETE") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        await db.prepare("DELETE FROM reviews WHERE id = ? AND product_id = ?").bind(Number(revDelMatch[2]), Number(revDelMatch[1])).run();
        return json({ ok: true });
      }

      // Single product GET/PUT/PATCH/DELETE
      const prodMatch = pathname.match(/^\/api\/products\/(\d+)$/);
      if (prodMatch) {
        const pid = Number(prodMatch[1]);
        if (method === "GET") {
          const r = await db.prepare("SELECT * FROM products WHERE id = ?").bind(pid).first<any>();
          if (!r) return json({ error: "Product not found" }, 404);
          const { results: variants } = await db.prepare("SELECT label, price, regular_price FROM product_variants WHERE product_id = ?").bind(pid).all();
          const { results: imgs } = await db.prepare("SELECT url FROM images WHERE product_id = ? ORDER BY sort_order ASC, id ASC").bind(pid).all<any>();
          const { results: reviews } = await db.prepare("SELECT id, author, location, review_date AS date, comment, rating, verified FROM reviews WHERE product_id = ? ORDER BY id ASC").bind(pid).all<any>();
          return json({
            ...r,
            on_sale: Boolean(r.on_sale),
            in_stock: Boolean(r.in_stock),
            categories: [r.category_name],
            category_slugs: [r.category_slug],
            variants: variants || [],
            images: (imgs || []).map((i) => i.url),
            reviews: (reviews || []).map((rv) => ({ ...rv, verified: Boolean(rv.verified) })),
          });
        }
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const existing = await db.prepare("SELECT * FROM products WHERE id = ?").bind(pid).first<any>();
        if (!existing) return json({ error: "Product not found" }, 404);

        if (method === "DELETE") {
          const refs = await db.prepare("SELECT COUNT(*) AS c FROM order_items WHERE product_id = ?").bind(pid).first<{ c: number }>();
          if ((refs?.c || 0) > 0) return json({ error: "এই পণ্যটির নামে অর্ডার রয়েছে। স্টক আউট করে রাখুন।" }, 409);
          await db.prepare("DELETE FROM products WHERE id = ?").bind(pid).run();
          return json({ ok: true });
        }
        const b: any = await request.json().catch(() => ({}));
        if (method === "PATCH") {
          await db.prepare("UPDATE products SET in_stock = ?, is_bestseller = ?, is_hero = ? WHERE id = ?")
            .bind(
              b.in_stock === undefined ? existing.in_stock : b.in_stock ? 1 : 0,
              b.is_bestseller === undefined ? existing.is_bestseller : b.is_bestseller ? 1 : 0,
              b.is_hero === undefined ? existing.is_hero : b.is_hero ? 1 : 0,
              pid,
            ).run();
          return json({ ok: true });
        }
        if (method === "PUT") {
          const price = Math.round(Number(b.price ?? existing.price));
          const reg = Math.max(price, Math.round(Number(b.regular_price ?? existing.regular_price)));
          const onSale = reg > price ? 1 : 0;
          const disc = onSale ? Math.round(((reg - price) / reg) * 100) : 0;
          await db.prepare(
            `UPDATE products SET name=?, price=?, regular_price=?, on_sale=?, discount_percent=?, category_slug=?, category_name=?, thumbnail=?, in_stock=?, origin=?, default_variant=?, short_description=?, description=?, is_bestseller=?, is_hero=? WHERE id=?`,
          ).bind(
            String(b.name ?? existing.name), price, reg, onSale, disc,
            String(b.category_slug ?? existing.category_slug), String(b.category_name ?? existing.category_name),
            String(b.thumbnail ?? existing.thumbnail), b.in_stock === undefined ? existing.in_stock : b.in_stock ? 1 : 0,
            String(b.origin ?? existing.origin), String(b.default_variant ?? existing.default_variant),
            String(b.short_description ?? existing.short_description ?? ""), String(b.description ?? existing.description ?? ""),
            b.is_bestseller === undefined ? existing.is_bestseller : b.is_bestseller ? 1 : 0,
            b.is_hero === undefined ? existing.is_hero : b.is_hero ? 1 : 0,
            pid,
          ).run();
          if (Array.isArray(b.variants)) {
            await db.prepare("DELETE FROM product_variants WHERE product_id = ?").bind(pid).run();
            for (const v of b.variants) {
              const vp = Math.max(1, Math.round(Number(v.price) || price));
              await db.prepare("INSERT INTO product_variants (product_id, label, price, regular_price) VALUES (?, ?, ?, ?)")
                .bind(pid, String(v.label), vp, Math.max(vp, Math.round(Number(v.regular_price) || vp))).run();
            }
          }
          if (Array.isArray(b.images)) {
            await db.prepare("DELETE FROM images WHERE product_id = ?").bind(pid).run();
            for (let i = 0; i < b.images.length; i++) {
              await db.prepare("INSERT INTO images (product_id, url, sort_order) VALUES (?, ?, ?)").bind(pid, String(b.images[i]), i).run();
            }
          }
          return json({ ok: true });
        }
      }

      // Orders
      if (pathname === "/api/orders" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const { results: orders } = await db.prepare("SELECT * FROM orders ORDER BY created_at DESC, id DESC").all<any>();
        const { results: items } = await db.prepare("SELECT * FROM order_items").all<any>();
        return json((orders || []).map((o) => formatOrder(o, (items || []).filter((it) => it.order_id === o.id))));
      }

      if (pathname === "/api/orders" && method === "POST") {
        const b: any = await request.json().catch(() => ({}));
        const items = Array.isArray(b.items) ? b.items : [];
        const c = b.customer || {};
        const phone = normalizeBdPhone(c.phone);
        if (!c.name || !isValidBdPhone(phone) || !c.address || items.length === 0) {
          return json({ error: "সঠিক নাম, মোবাইল নম্বর, ঠিকানা ও পণ্য দিন।" }, 400);
        }
        let subtotal = 0;
        const resolvedItems: any[] = [];
        for (const it of items) {
          const p = await db.prepare("SELECT * FROM products WHERE id = ?").bind(Number(it.productId)).first<any>();
          if (!p || p.in_stock !== 1) return json({ error: "পণ্য পাওয়া যায়নি বা স্টক নেই।" }, 400);
          const v = await db.prepare("SELECT price FROM product_variants WHERE product_id = ? AND label = ?").bind(p.id, String(it.variantLabel || p.default_variant)).first<{ price: number }>();
          const unitPrice = v?.price ?? p.price;
          const qty = Math.max(1, Math.min(999, Math.round(Number(it.quantity) || 1)));
          subtotal += unitPrice * qty;
          resolvedItems.push({ productId: p.id, name: p.name, variantLabel: String(it.variantLabel || p.default_variant), quantity: qty, unitPrice, thumbnail: p.thumbnail });
        }
        let discount = 0;
        let couponRow: any = null;
        if (b.coupon) {
          couponRow = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(String(b.coupon).trim().toUpperCase()).first();
          if (couponRow?.type === "percent") discount = Math.round(subtotal * (Number(couponRow.value) / 100));
        }
        const settings = await getSettings(db);
        const del = settings.delivery || DEFAULT_SETTINGS.delivery;
        const net = Math.max(0, subtotal - discount);
        const area = c.area === "outside" ? "outside" : "dhaka";
        const shipping = couponRow?.type === "free_shipping" || net >= Number(del.freeShippingThreshold ?? 1500) ? 0 : area === "outside" ? Number(del.outsideDhakaFee ?? 120) : Number(del.insideDhakaFee ?? 60);
        const total = net + shipping;

        const { results: existingIds } = await db.prepare("SELECT id FROM orders WHERE id LIKE 'ORD-%'").all<{ id: string }>();
        let maxNum = 1042;
        for (const r of existingIds || []) {
          const m = /^ORD-(\d+)$/.exec(r.id);
          if (m) maxNum = Math.max(maxNum, Number(m[1]));
        }
        const nextNum = maxNum + 1;
        const orderId = `ORD-${nextNum}`;
        const dateText = new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
        const timeline = JSON.stringify([
          { step: "অর্ডার গৃহীত", time: dateText, detail: "আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে", done: true },
          { step: "প্রস্তুত হচ্ছে", time: "চলমান", detail: "মান যাচাই ও নিরাপদ প্যাকেজিং প্রক্রিয়াধীন", done: false },
          { step: "কুরিয়ারে হস্তান্তর", time: "অপেক্ষমান", detail: "Steadfast Express-এ হস্তান্তরের জন্য প্রস্তুত", done: false },
          { step: "ডেলিভারি সম্পন্ন", time: "অপেক্ষমান", detail: "আপনার ঠিকানায় পৌঁছে দেওয়া হবে", done: false },
        ]);

        await db.prepare(
          `INSERT INTO orders (id, order_date, status, subtotal, discount, shipping, total, coupon, customer_name, customer_phone, customer_email, customer_address, division, district, upazila, union_name, delivery_area, payment_method, payment_number, payment_trx_id, courier, tracking_code, estimated_delivery, timeline, note)
           VALUES (?, ?, 'প্রক্রিয়াধীন', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Steadfast Express', ?, ?, ?, ?)`,
        ).bind(
          orderId, dateText, subtotal, discount, shipping, total, couponRow?.code || null,
          String(c.name).trim(), phone, String(c.email || ""), String(c.address).trim(),
          String(c.division || ""), String(c.district || ""), String(c.upazila || ""), String(c.union || ""),
          area, String(c.paymentMethod || "cod"), String(c.paymentNumber || ""), String(c.paymentTrxId || ""),
          `SF-BD-${894200 + nextNum}`, area === "dhaka" ? "২৪–৪৮ ঘণ্টা" : "২–৪ কর্মদিবস", timeline, String(c.note || ""),
        ).run();

        for (const it of resolvedItems) {
          await db.prepare("INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .bind(orderId, it.productId, it.name, it.variantLabel, it.quantity, it.unitPrice, it.thumbnail).run();
        }
        const saved = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
        return json({ ok: true, id: orderId, order: formatOrder(saved, resolvedItems) }, 201);
      }

      const ordMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
      if (ordMatch && method === "PATCH") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const order = await db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").bind(ordMatch[1]).first<any>();
        if (!order) return json({ error: "Order not found" }, 404);
        const b: any = await request.json().catch(() => ({}));
        const nextStatus = b.status || order.status;
        const nextCourier = b.courier ?? order.courier;
        const nextTracking = b.trackingCode ?? order.tracking_code;
        const nextEta = b.estimatedDelivery ?? order.estimated_delivery;
        await db.prepare("UPDATE orders SET status=?, courier=?, tracking_code=?, estimated_delivery=? WHERE id=?")
          .bind(nextStatus, nextCourier, nextTracking, nextEta, order.id).run();
        const updated = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(order.id).first();
        const { results: items } = await db.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(order.id).all();
        return json(formatOrder(updated, items || []));
      }

      const cancelMatch = pathname.match(/^\/api\/orders\/([^/]+)\/cancel$/);
      if (cancelMatch && method === "PATCH") {
        const order = await db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").bind(cancelMatch[1]).first<any>();
        if (!order) return json({ error: "Order not found" }, 404);
        const adminOk = await isAdmin(request, env);
        const b: any = await request.json().catch(() => ({}));
        if (!adminOk && normalizeBdPhone(b.phone || url.searchParams.get("phone")) !== normalizeBdPhone(order.customer_phone)) {
          return json({ error: "Phone verification failed" }, 403);
        }
        if (order.status !== "প্রক্রিয়াধীন") return json({ error: "শুধুমাত্র প্রক্রিয়াধীন অর্ডার বাতিল করা যাবে" }, 409);
        await db.prepare("UPDATE orders SET status = 'বাতিল' WHERE id = ?").bind(order.id).run();
        return json({ ok: true, id: order.id, status: "বাতিল" });
      }

      // Contact
      if (pathname === "/api/contact" && method === "POST") {
        const b: any = await request.json().catch(() => ({}));
        if (!b.name || !isValidBdPhone(b.phone) || !b.message) return json({ error: "সঠিক নাম, ফোন ও বার্তা দিন।" }, 400);
        const res = await db.prepare("INSERT INTO contact_messages (name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?)")
          .bind(String(b.name), normalizeBdPhone(b.phone), String(b.email || ""), String(b.subject || "সাধারণ জিজ্ঞাসা"), String(b.message)).run();
        return json({ ok: true, id: res.meta.last_row_id }, 201);
      }
      if (pathname === "/api/contact" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const { results } = await db.prepare("SELECT * FROM contact_messages ORDER BY id DESC").all<any>();
        return json((results || []).map((r) => ({ ...r, is_read: Boolean(r.is_read) })));
      }
      const contactMatch = pathname.match(/^\/api\/contact\/(\d+)$/);
      if (contactMatch) {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const cid = Number(contactMatch[1]);
        if (method === "PATCH") {
          const b: any = await request.json().catch(() => ({}));
          await db.prepare("UPDATE contact_messages SET is_read = ? WHERE id = ?").bind(b.is_read ? 1 : 0, cid).run();
          return json({ ok: true, id: cid, is_read: Boolean(b.is_read) });
        }
        if (method === "DELETE") {
          await db.prepare("DELETE FROM contact_messages WHERE id = ?").bind(cid).run();
          return json({ ok: true });
        }
      }

      // Admin Auth & Routes
      if (pathname === "/api/admin/login" && method === "POST") {
        const b: any = await request.json().catch(() => ({}));
        if (!b.password || String(b.password).trim() !== getAdminPassword(env)) {
          return json({ error: "ভুল অ্যাডমিন পাসওয়ার্ড।" }, 401);
        }
        return json({ ok: true, ...(await issueToken(env)) });
      }
      if (pathname === "/api/admin/verify" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        return json({ ok: true });
      }
      if (pathname === "/api/admin/categories" && method === "GET") {
        const { results } = await db.prepare("SELECT * FROM categories ORDER BY sort_order ASC, name ASC").all<any>();
        return json((results || []).map((c) => ({ ...c, active: Boolean(c.active) })));
      }
      if (pathname === "/api/admin/categories" && method === "POST") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const b: any = await request.json().catch(() => ({}));
        const slug = String(b.slug || "").trim().toLowerCase().replace(/[^a-z0-9-_]/g, "");
        const name = String(b.name || "").trim();
        if (!slug || !name) return json({ error: "স্লাগ ও নাম আবশ্যক।" }, 400);
        await db.prepare("INSERT INTO categories (slug, name, icon, sort_order, active) VALUES (?, ?, ?, ?, 1) ON CONFLICT(slug) DO UPDATE SET name=excluded.name, icon=excluded.icon, sort_order=excluded.sort_order")
          .bind(slug, name, String(b.icon || "Leaf"), Number(b.sort_order || 10)).run();
        return json({ slug, name, icon: b.icon || "Leaf", active: true }, 201);
      }
      const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
      if (catMatch) {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const slug = catMatch[1];
        if (method === "DELETE") {
          await db.prepare("DELETE FROM categories WHERE slug = ?").bind(slug).run();
          return json({ ok: true });
        }
        if (method === "PATCH") {
          const ex = await db.prepare("SELECT * FROM categories WHERE slug = ?").bind(slug).first<any>();
          if (!ex) return json({ error: "Not found" }, 404);
          const b: any = await request.json().catch(() => ({}));
          await db.prepare("UPDATE categories SET name=?, icon=?, active=? WHERE slug=?")
            .bind(b.name ?? ex.name, b.icon ?? ex.icon, b.active === undefined ? ex.active : b.active ? 1 : 0, slug).run();
          return json({ ok: true });
        }
      }

      if (pathname === "/api/admin/settings" && method === "GET") {
        return json(await getSettings(db));
      }
      const setMatch = pathname.match(/^\/api\/admin\/settings\/([^/]+)$/);
      if (setMatch && method === "PUT") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const b: any = await request.json().catch(() => ({}));
        const val = b?.value ?? b;
        await db.prepare("INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=datetime('now')")
          .bind(setMatch[1], JSON.stringify(val)).run();
        return json({ ok: true, settings: await getSettings(db) });
      }

      if (pathname === "/api/admin/analytics" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const oStats = await db.prepare("SELECT COUNT(*) AS totalOrders, COALESCE(SUM(CASE WHEN status!='বাতিল' THEN total ELSE 0 END),0) AS totalRevenue, COALESCE(SUM(CASE WHEN status='প্রক্রিয়াধীন' THEN 1 ELSE 0 END),0) AS pendingOrders, COALESCE(SUM(CASE WHEN status='পাঠানো হয়েছে' THEN 1 ELSE 0 END),0) AS shippedOrders, COALESCE(SUM(CASE WHEN status='ডেলিভারি সম্পন্ন' THEN 1 ELSE 0 END),0) AS deliveredOrders, COALESCE(SUM(CASE WHEN status='বাতিল' THEN 1 ELSE 0 END),0) AS cancelledOrders FROM orders").first();
        const pStats = await db.prepare("SELECT COUNT(*) AS totalProducts, COALESCE(SUM(CASE WHEN in_stock=0 THEN 1 ELSE 0 END),0) AS outOfStockCount FROM products").first();
        const unread = await db.prepare("SELECT COUNT(*) AS c FROM contact_messages WHERE is_read=0").first<{ c: number }>();
        const activeCp = await db.prepare("SELECT COUNT(*) AS c FROM coupons WHERE active=1").first<{ c: number }>();
        const { results: topProducts } = await db.prepare("SELECT oi.product_id AS productId, oi.name, SUM(oi.quantity) AS unitsSold, SUM(oi.quantity*oi.unit_price) AS revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status!='বাতিল' GROUP BY oi.product_id, oi.name ORDER BY unitsSold DESC LIMIT 5").all();
        return json({ ...oStats, ...pStats, unreadMessages: unread?.c || 0, activeCoupons: activeCp?.c || 0, topProducts: topProducts || [] });
      }

      if (pathname === "/api/admin/coupons" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const { results } = await db.prepare("SELECT * FROM coupons ORDER BY code ASC").all<any>();
        return json((results || []).map((c) => ({ ...c, active: Boolean(c.active) })));
      }
      if (pathname === "/api/admin/coupons" && method === "POST") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const b: any = await request.json().catch(() => ({}));
        const code = String(b.code || "").trim().toUpperCase();
        const type = b.type === "free_shipping" ? "free_shipping" : "percent";
        const value = type === "free_shipping" ? 0 : Math.min(100, Math.max(1, Number(b.value) || 10));
        await db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1) ON CONFLICT(code) DO UPDATE SET type=excluded.type, value=excluded.value, active=1")
          .bind(code, type, value).run();
        return json({ code, type, value, active: true }, 201);
      }
      const cpMatch = pathname.match(/^\/api\/admin\/coupons\/([^/]+)$/);
      if (cpMatch) {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const code = cpMatch[1].toUpperCase();
        if (method === "PATCH") {
          const b: any = await request.json().catch(() => ({}));
          await db.prepare("UPDATE coupons SET active=? WHERE code=?").bind(b.active ? 1 : 0, code).run();
          return json({ ok: true });
        }
        if (method === "DELETE") {
          await db.prepare("DELETE FROM coupons WHERE code=?").bind(code).run();
          return json({ ok: true });
        }
      }

      if (pathname === "/api/admin/reviews" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const { results } = await db.prepare("SELECT r.id, r.product_id AS productId, p.name AS productName, r.author, r.location, r.review_date AS date, r.comment, r.rating, r.verified FROM reviews r JOIN products p ON p.id=r.product_id ORDER BY r.id DESC").all();
        return json(results || []);
      }

      if (pathname === "/api/admin/media" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const { results } = await db.prepare("SELECT * FROM media_assets ORDER BY id DESC").all();
        const builtin = [
          "ghee-hd-1.jpg", "ghee-hd-2.jpg", "honey-1.jpg", "honey-2.jpg",
          "tea-jar-1.jpg", "tea-loose-1.jpg", "dates-1.jpg", "cashews-1.jpg",
          "almonds-1.jpg", "oil-1.jpg", "spices-hd-1.jpg", "serum-hd-1.jpg",
        ].map((f) => ({ id: f, filename: f, url: `/images/hd/${f}`, source: "builtin" }));
        return json({ uploaded: results || [], builtin });
      }

      if (pathname === "/api/admin/upload" && method === "POST") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const b: any = await request.json().catch(() => ({}));
        if (typeof b.dataUrl !== "string" || !b.dataUrl.startsWith("data:image/")) {
          return json({ error: "বৈধ ছবি দিন" }, 400);
        }
        const filename = String(b.filename || `img-${Date.now()}.png`);
        await db.prepare("INSERT INTO media_assets (filename, url, size) VALUES (?, ?, ?)").bind(filename, b.dataUrl, b.dataUrl.length).run();
        return json({ ok: true, filename, url: b.dataUrl }, 201);
      }

      if (pathname === "/api/admin/backup" && method === "GET") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const products = (await db.prepare("SELECT * FROM products ORDER BY id DESC").all()).results;
        const categories = (await db.prepare("SELECT * FROM categories ORDER BY sort_order ASC").all()).results;
        const coupons = (await db.prepare("SELECT * FROM coupons ORDER BY code ASC").all()).results;
        const orders = (await db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all()).results;
        const settings = await getSettings(db);
        return json({ exportedAt: new Date().toISOString(), brand: "শুদ্ধ বাজার", products, categories, coupons, orders, settings });
      }

      if (pathname === "/api/admin/restore" && method === "POST") {
        if (!(await isAdmin(request, env))) return json({ error: "Unauthorized" }, 401);
        const b: any = await request.json().catch(() => ({}));
        if (b.settings && typeof b.settings === "object") {
          for (const key of ["brand", "hero", "trustBadges", "promo", "delivery", "about"]) {
            if (b.settings[key] !== undefined) {
              await db.prepare("INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json")
                .bind(key, JSON.stringify(b.settings[key])).run();
            }
          }
        }
        return json({ ok: true });
      }

      return json({ error: "Not found" }, 404);
    } catch (err: any) {
      return json({ error: err?.message || "Internal server error" }, 500);
    }
  },
};
