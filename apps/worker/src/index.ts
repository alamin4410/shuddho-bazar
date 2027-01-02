interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ADMIN_API_KEY?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_INITIAL_PASSWORD?: string;
  ADMIN_TOKEN_SECRET?: string;
}

type AdminRole = "admin" | "manager" | "moderator" | "cashier";

interface AdminUser {
  id: number;
  username: string;
  fullName: string;
  role: AdminRole;
  isSystemKey: boolean;
  permissions: string[];
}

const VALID_ROLES: AdminRole[] = ["admin", "manager", "moderator", "cashier"];

const ROLE_PERMISSIONS: Record<AdminRole, string[]> = {
  admin: [
    "analytics:read",
    "products:write",
    "categories:write",
    "orders:read",
    "orders:write",
    "coupons:read",
    "coupons:write",
    "settings:write",
    "media:read",
    "media:write",
    "inbox:read",
    "inbox:write",
    "reviews:read",
    "reviews:write",
    "backup:read",
    "backup:write",
    "staff:manage",
  ],
  manager: [
    "analytics:read",
    "products:write",
    "categories:write",
    "orders:read",
    "orders:write",
    "coupons:read",
    "coupons:write",
    "settings:write",
    "media:read",
    "media:write",
    "inbox:read",
    "inbox:write",
    "reviews:read",
    "reviews:write",
  ],
  moderator: [
    "analytics:read",
    "media:read",
    "media:write",
    "inbox:read",
    "inbox:write",
    "reviews:read",
    "reviews:write",
  ],
  cashier: [
    "analytics:read",
    "orders:read",
    "orders:write",
    "coupons:read",
  ],
};

const PBKDF2_ITERATIONS = 100_000;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

function getPermissionsForRole(role: string): string[] {
  return ROLE_PERMISSIONS[role as AdminRole] ? [...ROLE_PERMISSIONS[role as AdminRole]] : [];
}

function hasPermission(user: AdminUser | null, permission: string): boolean {
  if (!user) return false;
  return user.permissions.includes(permission);
}

function normalizeUsername(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

function isValidUsername(raw: unknown): boolean {
  return /^[a-z0-9_.-]{3,32}$/.test(normalizeUsername(raw));
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPassword(password: string, existingSalt?: string): Promise<{ salt: string; hash: string }> {
  const saltBytes = existingSalt
    ? base64UrlToBytes(existingSalt)
    : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: PBKDF2_ITERATIONS },
    keyMaterial,
    256,
  );
  return {
    salt: bytesToBase64Url(saltBytes),
    hash: bytesToBase64Url(new Uint8Array(bits)),
  };
}

async function verifyPassword(password: string, salt: string, expectedHash: string): Promise<boolean> {
  if (!password || !salt || !expectedHash) return false;
  try {
    const { hash } = await hashPassword(password, salt);
    return timingSafeEqualStr(hash, expectedHash);
  } catch {
    return false;
  }
}

const BENGALI_TO_ASCII: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

function toAsciiDigits(raw: unknown): string {
  return String(raw ?? "").replace(/[০-৯]/g, (ch) => BENGALI_TO_ASCII[ch] ?? ch);
}

function normalizeBdPhone(raw: unknown): string {
  const digits = toAsciiDigits(raw).replace(/\D/g, "");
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

const DEV_FALLBACK_SECRET = "shuddho-admin-dev";
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getAdminKey(env: Env): string | null {
  const configured = String(env.ADMIN_API_KEY || "").trim();
  if (!configured || configured === DEV_FALLBACK_SECRET || configured.length < 16) {
    return null;
  }
  return configured;
}

function getTokenSecret(env: Env): string | null {
  const configured = String(env.ADMIN_TOKEN_SECRET || "").trim();
  if (configured && configured !== DEV_FALLBACK_SECRET && configured.length >= 16) {
    return configured;
  }
  return getAdminKey(env);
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
  return bytesToBase64Url(new Uint8Array(sig));
}

async function issueToken(
  env: Env,
  user: { id: number; username: string; role: string },
): Promise<{ token: string; expiresAt: number }> {
  const secret = getTokenSecret(env);
  if (!secret) {
    throw new Error("Server secret is not configured");
  }
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const payloadBytes = new TextEncoder().encode(
    JSON.stringify({ sub: user.id, username: user.username, role: user.role, exp: expiresAt }),
  );
  const encoded = bytesToBase64Url(payloadBytes);
  const sig = await hmacSign(secret, encoded);
  return { token: `${encoded}.${sig}`, expiresAt };
}

async function resolveAdminUser(req: Request, env: Env): Promise<AdminUser | null> {
  const keyHeader = req.headers.get("X-Admin-Key");
  const expectedKey = getAdminKey(env);
  if (keyHeader && expectedKey && timingSafeEqualStr(keyHeader, expectedKey)) {
    return {
      id: 0,
      username: "system",
      fullName: "System Admin",
      role: "admin",
      isSystemKey: true,
      permissions: getPermissionsForRole("admin"),
    };
  }

  const secret = getTokenSecret(env);
  if (!secret) return null;
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const parts = auth.slice(7).trim().split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = await hmacSign(secret, encoded);
  if (!timingSafeEqualStr(sig, expected)) return null;

  try {
    const jsonText = new TextDecoder().decode(base64UrlToBytes(encoded));
    const payload = JSON.parse(jsonText);
    if (!payload || Number(payload.exp) <= Date.now() || !Number.isInteger(Number(payload.sub))) {
      return null;
    }
    const row = await env.DB.prepare(
      "SELECT id, username, full_name, role, active FROM admin_users WHERE id = ?",
    )
      .bind(Number(payload.sub))
      .first<any>();
    if (!row || row.active !== 1 || !VALID_ROLES.includes(row.role)) return null;

    return {
      id: row.id,
      username: row.username,
      fullName: row.full_name,
      role: row.role as AdminRole,
      isSystemKey: false,
      permissions: getPermissionsForRole(row.role),
    };
  } catch {
    return null;
  }
}

async function requirePerm(
  req: Request,
  env: Env,
  permission?: string,
): Promise<{ user: AdminUser; error?: undefined } | { user?: undefined; error: Response }> {
  const user = await resolveAdminUser(req, env);
  if (!user) {
    return { error: json({ error: "অ্যাডমিন অনুমোদন প্রয়োজন (Unauthorized)" }, 401) };
  }
  if (permission && !hasPermission(user, permission)) {
    return { error: json({ error: "আপনার এই কাজের অনুমতি নেই (Forbidden)" }, 403) };
  }
  return { user };
}

function formatStaffRow(row: any) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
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
      productId: it.product_id ?? it.productId,
      name: it.name,
      variantLabel: it.variant_label ?? it.variantLabel,
      quantity: it.quantity,
      unitPrice: it.unit_price ?? it.unitPrice,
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
      const assetRes = await env.ASSETS.fetch(request);
      const ct = assetRes.headers.get("content-type") || "";
      if (pathname.startsWith("/assets/") && ct.includes("text/html")) {
        return new Response("Asset not found", {
          status: 404,
          headers: {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
      const res = new Response(assetRes.body, assetRes);
      if (ct.includes("text/html")) {
        res.headers.set("Cache-Control", "no-cache, must-revalidate");
      } else if (pathname.startsWith("/assets/")) {
        res.headers.set("Cache-Control", "public, max-age=31536000, immutable");
      } else if (pathname.startsWith("/images/") || pathname.startsWith("/fonts/")) {
        res.headers.set("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
      }
      res.headers.set("X-Content-Type-Options", "nosniff");
      res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      return res;
    }

    const db = env.DB;

    try {
      // Health
      if (pathname === "/api/health" && method === "GET") {
        const row = await db.prepare("SELECT COUNT(*) AS productCount FROM products").first<{ productCount: number }>();
        return json({ status: "ok", brand: "শুদ্ধ বাজার", products: row?.productCount || 0 });
      }

      // Coupons validate (public)
      if (pathname === "/api/coupons/validate" && method === "POST") {
        const body: any = await request.json().catch(() => ({}));
        const code = String(body?.code || "").trim().toUpperCase();
        if (!code) return json({ ok: false, message: "অনুগ্রহ করে কুপন কোড লিখুন।" }, 400);
        const coupon = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(code).first();
        if (!coupon) return json({ ok: false, message: "সঠিক কুপন কোড দিন" }, 404);
        return json({ ok: true, coupon });
      }

      // Products list (public)
      if (pathname === "/api/products" && method === "GET") {
        const category = url.searchParams.get("category");
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();
        const { results: rows } = await db.prepare("SELECT * FROM products ORDER BY id DESC").all<any>();
        const { results: allVars } = await db.prepare("SELECT product_id, label, price, regular_price FROM product_variants").all<any>();
        const { results: allImgs } = await db.prepare("SELECT product_id, url FROM images ORDER BY sort_order ASC, id ASC").all<any>();
        const { results: allRevs } = await db.prepare("SELECT id, product_id, author, location, review_date AS date, comment, rating, verified FROM reviews ORDER BY id ASC").all<any>();

        const varsMap = new Map<number, any[]>();
        for (const v of allVars || []) {
          let list = varsMap.get(v.product_id);
          if (!list) { list = []; varsMap.set(v.product_id, list); }
          list.push({ label: v.label, price: v.price, regular_price: v.regular_price });
        }
        const imgsMap = new Map<number, string[]>();
        for (const im of allImgs || []) {
          let list = imgsMap.get(im.product_id);
          if (!list) { list = []; imgsMap.set(im.product_id, list); }
          list.push(im.url);
        }
        const revsMap = new Map<number, any[]>();
        for (const rv of allRevs || []) {
          let list = revsMap.get(rv.product_id);
          if (!list) { list = []; revsMap.set(rv.product_id, list); }
          list.push({
            id: rv.id,
            author: rv.author,
            location: rv.location,
            date: rv.date,
            comment: rv.comment,
            rating: rv.rating,
            verified: Boolean(rv.verified),
          });
        }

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
          variants: varsMap.get(r.id) || [],
          images: imgsMap.get(r.id) || [],
          reviews: revsMap.get(r.id) || [],
        }));
        return json({ count: products.length, products });
      }

      // Create product (products:write -> admin, manager)
      if (pathname === "/api/products" && method === "POST") {
        const auth = await requirePerm(request, env, "products:write");
        if (auth.error) return auth.error;
        const b: any = await request.json().catch(() => ({}));
        const name = String(b.name ?? "").trim();
        const price = Math.round(Number(b.price));
        if (!name || !Number.isFinite(price) || price <= 0) return json({ error: "সঠিক নাম ও মূল্য দিন।" }, 400);
        const reg = Math.max(price, Math.round(Number(b.regular_price ?? price) || price));
        const onSale = reg > price ? 1 : 0;
        const disc = onSale ? Math.round(((reg - price) / reg) * 100) : 0;
        const maxRow = await db.prepare("SELECT COALESCE(MAX(id), 1300) AS m FROM products").first<{ m: number }>();
        const reqId = Number(b.id);
        if (Number.isInteger(reqId) && reqId > 0) {
          const dup = await db.prepare("SELECT id FROM products WHERE id = ?").bind(reqId).first();
          if (dup) return json({ error: "এই প্রোডাক্ট ID আগে থেকেই ব্যবহৃত হচ্ছে।" }, 409);
        }
        const newId = Number.isInteger(reqId) && reqId > 0 ? reqId : (maxRow?.m || 1300) + 1;
        const cleanSlug = String(b.slug || "").trim() || name.toLowerCase().replace(/\s+/g, "-").replace(/[^\p{L}\p{N}-]+/gu, "") || `product-${newId}`;
        const catSlug = String(b.category_slug || "wellness").trim();
        const catName = String(b.category_name || catSlug).trim();
        const thumb = String(b.thumbnail || "/images/hd/shuddho-ghee.jpg").trim() || "/images/hd/shuddho-ghee.jpg";
        const defVar = String(b.default_variant || "৫০০ গ্রাম").trim() || "৫০০ গ্রাম";

        await db.prepare(
          `INSERT INTO products (id, name, slug, price, regular_price, on_sale, discount_percent, category_slug, category_name, thumbnail, rating, review_count, in_stock, origin, default_variant, short_description, description, is_bestseller, is_hero)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.9, 0, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            newId, name, cleanSlug, price, reg, onSale, disc, catSlug, catName, thumb,
            b.in_stock === false || b.in_stock === 0 ? 0 : 1, String(b.origin || "বাংলাদেশ"), defVar,
            String(b.short_description || ""), String(b.description || ""),
            b.is_bestseller ? 1 : 0, b.is_hero ? 1 : 0,
          )
          .run();

        const variants = Array.isArray(b.variants) && b.variants.length > 0 ? b.variants : [{ label: defVar, price, regular_price: reg }];
        const savedVariants: any[] = [];
        for (const v of variants) {
          const vp = Math.max(1, Math.round(Number(v.price) || price));
          const vr = Math.max(vp, Math.round(Number(v.regular_price) || vp));
          const vl = String(v.label || defVar).trim() || defVar;
          await db.prepare("INSERT INTO product_variants (product_id, label, price, regular_price) VALUES (?, ?, ?, ?)")
            .bind(newId, vl, vp, vr).run();
          savedVariants.push({ label: vl, price: vp, regular_price: vr });
        }
        const images = (Array.isArray(b.images) && b.images.length > 0 ? b.images : [thumb])
          .filter((u: unknown) => typeof u === "string" && u.trim() !== "")
          .map((u: string) => u.trim());
        for (let i = 0; i < images.length; i++) {
          await db.prepare("INSERT INTO images (product_id, url, sort_order) VALUES (?, ?, ?)").bind(newId, images[i], i).run();
        }
        const created = await db.prepare("SELECT * FROM products WHERE id = ?").bind(newId).first<any>();
        return json({
          ...created,
          on_sale: Boolean(created.on_sale),
          in_stock: Boolean(created.in_stock),
          is_bestseller: Boolean(created.is_bestseller),
          is_hero: Boolean(created.is_hero),
          categories: [created.category_name],
          category_slugs: [created.category_slug],
          variants: savedVariants,
          images,
          reviews: [],
        }, 201);
      }

      // Product reviews POST (public)
      const revPostMatch = pathname.match(/^\/api\/products\/(\d+)\/reviews$/);
      if (revPostMatch && method === "POST") {
        const pid = Number(revPostMatch[1]);
        const productExists = await db.prepare("SELECT id FROM products WHERE id = ?").bind(pid).first();
        if (!productExists) return json({ error: "Product not found" }, 404);
        const b: any = await request.json().catch(() => ({}));
        const author = String(b.author ?? "").trim();
        const location = String(b.location ?? "ঢাকা").trim().slice(0, 80) || "ঢাকা";
        const comment = String(b.comment ?? "").trim();
        const rating = Math.min(5, Math.max(1, Math.round(Number(b.rating) || 5)));
        if (!author || author.length > 100) return json({ error: "অনুগ্রহ করে আপনার নাম লিখুন (সর্বোচ্চ ১০০ অক্ষর)।" }, 400);
        if (!comment || comment.length > 1000) return json({ error: "অনুগ্রহ করে আপনার মন্তব্য লিখুন (সর্বোচ্চ ১০০০ অক্ষর)।" }, 400);
        const date = new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
        await db.prepare("INSERT INTO reviews (product_id, author, location, review_date, comment, rating, verified) VALUES (?, ?, ?, ?, ?, ?, 1)")
          .bind(pid, author, location, date, comment, rating).run();
        const stats = await db.prepare("SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 4.8) AS avg FROM reviews WHERE product_id = ?").bind(pid).first<{ cnt: number; avg: number }>();
        const roundedAvg = Number((stats?.avg || 5).toFixed(1));
        await db.prepare("UPDATE products SET review_count = ?, rating = ? WHERE id = ?").bind(stats?.cnt || 1, roundedAvg, pid).run();
        return json({
          ok: true,
          review: { author, location, date, comment, rating, verified: true },
          rating: roundedAvg,
          review_count: stats?.cnt || 1,
        }, 201);
      }

      // Product review DELETE (reviews:write -> admin, manager, moderator)
      const revDelMatch = pathname.match(/^\/api\/products\/(\d+)\/reviews\/(\d+)$/);
      if (revDelMatch && method === "DELETE") {
        const auth = await requirePerm(request, env, "reviews:write");
        if (auth.error) return auth.error;
        const pid = Number(revDelMatch[1]);
        const rid = Number(revDelMatch[2]);
        const delRes = await db.prepare("DELETE FROM reviews WHERE id = ? AND product_id = ?").bind(rid, pid).run();
        if (!delRes.meta.changes) return json({ error: "Review not found" }, 404);
        const stats = await db.prepare("SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 4.8) AS avg FROM reviews WHERE product_id = ?").bind(pid).first<{ cnt: number; avg: number }>();
        await db.prepare("UPDATE products SET review_count = ?, rating = ? WHERE id = ?").bind(stats?.cnt || 0, Number((stats?.avg || 4.8).toFixed(1)), pid).run();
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
            is_bestseller: Boolean(r.is_bestseller),
            is_hero: Boolean(r.is_hero),
            categories: [r.category_name],
            category_slugs: [r.category_slug],
            variants: variants || [],
            images: (imgs || []).map((i) => i.url),
            reviews: (reviews || []).map((rv) => ({ ...rv, verified: Boolean(rv.verified) })),
          });
        }

        const auth = await requirePerm(request, env, "products:write");
        if (auth.error) return auth.error;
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
          const nextName = String(b.name ?? existing.name).trim();
          const price = Math.round(Number(b.price ?? existing.price));
          if (!nextName || !Number.isFinite(price) || price <= 0) {
            return json({ error: "সঠিক নাম ও মূল্য দিন।" }, 400);
          }
          const rawReg = Math.round(Number(b.regular_price ?? existing.regular_price));
          const reg = Number.isFinite(rawReg) && rawReg >= price ? rawReg : price;
          const onSale = reg > price ? 1 : 0;
          const disc = onSale ? Math.round(((reg - price) / reg) * 100) : 0;
          await db.prepare(
            `UPDATE products SET name=?, price=?, regular_price=?, on_sale=?, discount_percent=?, category_slug=?, category_name=?, thumbnail=?, in_stock=?, origin=?, default_variant=?, short_description=?, description=?, is_bestseller=?, is_hero=? WHERE id=?`,
          ).bind(
            nextName, price, reg, onSale, disc,
            String(b.category_slug ?? existing.category_slug), String(b.category_name ?? existing.category_name),
            String(b.thumbnail ?? existing.thumbnail), b.in_stock === undefined ? existing.in_stock : b.in_stock ? 1 : 0,
            String(b.origin ?? existing.origin), String(b.default_variant ?? existing.default_variant),
            String(b.short_description ?? existing.short_description ?? ""), String(b.description ?? existing.description ?? ""),
            b.is_bestseller === undefined ? existing.is_bestseller : b.is_bestseller ? 1 : 0,
            b.is_hero === undefined ? existing.is_hero : b.is_hero ? 1 : 0,
            pid,
          ).run();
          if (Array.isArray(b.variants) && b.variants.length > 0) {
            await db.prepare("DELETE FROM product_variants WHERE product_id = ?").bind(pid).run();
            for (const v of b.variants) {
              const vp = Math.max(1, Math.round(Number(v.price) || price));
              await db.prepare("INSERT INTO product_variants (product_id, label, price, regular_price) VALUES (?, ?, ?, ?)")
                .bind(pid, String(v.label || existing.default_variant).trim(), vp, Math.max(vp, Math.round(Number(v.regular_price) || vp))).run();
            }
          }
          if (Array.isArray(b.images)) {
            const cleanImgs = b.images.filter((u: unknown) => typeof u === "string" && u.trim() !== "");
            if (cleanImgs.length > 0) {
              await db.prepare("DELETE FROM images WHERE product_id = ?").bind(pid).run();
              for (let i = 0; i < cleanImgs.length; i++) {
                await db.prepare("INSERT INTO images (product_id, url, sort_order) VALUES (?, ?, ?)").bind(pid, cleanImgs[i].trim(), i).run();
              }
            }
          }
          return json({ ok: true });
        }
      }

      // Orders
      if (pathname === "/api/orders" && method === "GET") {
        const auth = await requirePerm(request, env, "orders:read");
        if (auth.error) return auth.error;
        const { results: orders } = await db.prepare("SELECT * FROM orders ORDER BY created_at DESC, id DESC").all<any>();
        const { results: items } = await db.prepare("SELECT * FROM order_items").all<any>();
        const itemsByOrder = new Map<string, any[]>();
        for (const it of items || []) {
          let list = itemsByOrder.get(it.order_id);
          if (!list) { list = []; itemsByOrder.set(it.order_id, list); }
          list.push(it);
        }
        return json((orders || []).map((o) => formatOrder(o, itemsByOrder.get(o.id) || [])));
      }

      if (pathname === "/api/orders" && method === "POST") {
        const b: any = await request.json().catch(() => ({}));
        const items = Array.isArray(b.items) ? b.items : [];
        const c = b.customer;
        if (!c || typeof c !== "object") {
          return json({ error: "Customer details are required" }, 400);
        }
        const customerName = String(c.name ?? "").trim();
        const phone = normalizeBdPhone(c.phone ?? "");
        const customerEmail = String(c.email ?? "").trim();
        const customerAddress = String(c.address ?? "").trim();
        const division = String(c.division ?? "").trim();
        const district = String(c.district ?? "").trim();
        const upazila = String(c.upazila ?? "").trim();
        const unionName = String(c.union ?? "").trim();
        const area = c.area === undefined ? "dhaka" : String(c.area).trim();
        const paymentMethod = c.paymentMethod === undefined ? "cod" : String(c.paymentMethod).trim();
        const paymentNumber = String(c.paymentNumber ?? "").trim();
        const paymentTrxId = String(c.paymentTrxId ?? "").trim();
        const customerNote = String(c.note ?? "").trim();

        if (!customerName || customerName.length > 120) {
          return json({ error: "Valid customer name is required" }, 400);
        }
        if (!isValidBdPhone(phone)) {
          return json({ error: "Valid Bangladeshi mobile number (01XXXXXXXXX) is required" }, 400);
        }
        if (customerEmail && (customerEmail.length > 160 || !isValidEmail(customerEmail))) {
          return json({ error: "Invalid email address" }, 400);
        }
        if (!customerAddress || customerAddress.length > 500) {
          return json({ error: "Valid delivery address is required" }, 400);
        }
        if (division.length > 100 || district.length > 100 || upazila.length > 100 || unionName.length > 100) {
          return json({ error: "Location field exceeds maximum length (100 characters)" }, 400);
        }
        if (customerNote.length > 500) {
          return json({ error: "Order note must be 500 characters or fewer" }, 400);
        }
        if (area !== "dhaka" && area !== "outside") {
          return json({ error: "Invalid delivery area" }, 400);
        }
        if (!["cod", "bkash", "nagad", "card"].includes(paymentMethod)) {
          return json({ error: "Invalid payment method" }, 400);
        }
        if (paymentMethod !== "cod") {
          if (paymentMethod === "card") {
            if (paymentNumber.length < 4 || paymentNumber.length > 64) {
              return json({ error: "Valid payment reference (4-64 characters) is required" }, 400);
            }
          } else if (!isValidBdPhone(paymentNumber)) {
            return json({ error: "Valid payment mobile number is required" }, 400);
          }
          if (paymentTrxId.length < 6 || paymentTrxId.length > 64) {
            return json({ error: "Transaction ID must be between 6 and 64 characters" }, 400);
          }
        }
        if (items.length === 0) {
          return json({ error: "Order must contain at least one item" }, 400);
        }

        let subtotal = 0;
        const resolvedItems: any[] = [];
        for (const it of items) {
          const pid = Number(it?.productId);
          const qty = Number(it?.quantity);
          if (!Number.isInteger(pid) || pid <= 0) {
            return json({ error: "Invalid product ID in order items" }, 400);
          }
          if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
            return json({ error: "Item quantity must be a positive integer" }, 400);
          }
          const p = await db.prepare("SELECT * FROM products WHERE id = ?").bind(pid).first<any>();
          if (!p) return json({ error: `Product ${pid} does not exist` }, 400);
          if (p.in_stock !== 1) return json({ error: `Product "${p.name}" is out of stock` }, 400);

          const { results: variants } = await db
            .prepare("SELECT label, price FROM product_variants WHERE product_id = ?")
            .bind(p.id)
            .all<{ label: string; price: number }>();
          const requestedVariant = String(it?.variantLabel ?? "").trim();
          let resolvedVariant = requestedVariant || p.default_variant;
          let unitPrice = p.price;
          if (variants && variants.length > 0) {
            const matched = variants.find((v) => v.label === resolvedVariant);
            if (matched) {
              unitPrice = matched.price;
            } else if (requestedVariant && requestedVariant !== p.default_variant) {
              return json({ error: `Invalid variant "${requestedVariant}" for product ${p.name}` }, 400);
            } else {
              const defVar = variants.find((v) => v.label === p.default_variant);
              if (defVar) unitPrice = defVar.price;
              resolvedVariant = p.default_variant;
            }
          }
          subtotal += unitPrice * qty;
          resolvedItems.push({ productId: p.id, name: p.name, variantLabel: resolvedVariant, quantity: qty, unitPrice, thumbnail: p.thumbnail || "" });
        }

        let discount = 0;
        let couponRow: any = null;
        if (b.coupon !== undefined && b.coupon !== null && String(b.coupon).trim() !== "") {
          const code = String(b.coupon).trim().toUpperCase();
          couponRow = await db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").bind(code).first();
          if (!couponRow) {
            return json({ error: "Invalid or inactive coupon code" }, 400);
          }
          if (couponRow.type === "percent") {
            const pct = Math.min(100, Math.max(0, Number(couponRow.value) || 0));
            discount = Math.round(subtotal * (pct / 100));
          }
        }

        const settings = await getSettings(db);
        const del = settings.delivery || DEFAULT_SETTINGS.delivery;
        const net = Math.max(0, subtotal - discount);
        const shipping = couponRow?.type === "free_shipping" || net >= Number(del.freeShippingThreshold ?? 1500) ? 0 : area === "outside" ? Number(del.outsideDhakaFee ?? 120) : Number(del.insideDhakaFee ?? 60);
        const total = Math.max(0, net + shipping);

        const maxRow = await db
          .prepare("SELECT MAX(CAST(SUBSTR(id, 5) AS INTEGER)) AS maxId FROM orders WHERE id GLOB 'ORD-[0-9]*'")
          .first<{ maxId: number | null }>();
        let nextNum = Math.max(1042, Number(maxRow?.maxId) || 1042) + 1;
        let orderId = `ORD-${nextNum}`;
        const dateText = new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
        const nowTime = new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" });
        const timeline = JSON.stringify([
          { step: "অর্ডার গৃহীত", time: `${dateText}, ${nowTime}`, detail: "আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে", done: true },
          { step: "প্রস্তুত হচ্ছে", time: "চলমান", detail: "মান যাচাই ও নিরাপদ প্যাকেজিং প্রক্রিয়াধীন", done: false },
          { step: "কুরিয়ারে হস্তান্তর", time: "অপেক্ষমান", detail: "Steadfast Express-এ হস্তান্তরের জন্য প্রস্তুত", done: false },
          { step: "ডেলিভারি সম্পন্ন", time: "অপেক্ষমান", detail: "আপনার ঠিকানায় পৌঁছে দেওয়া হবে", done: false },
        ]);

        let inserted = false;
        for (let attempt = 0; attempt < 6; attempt++) {
          orderId = `ORD-${nextNum}`;
          try {
            await db.prepare(
              `INSERT INTO orders (id, order_date, status, subtotal, discount, shipping, total, coupon, customer_name, customer_phone, customer_email, customer_address, division, district, upazila, union_name, delivery_area, payment_method, payment_number, payment_trx_id, courier, tracking_code, estimated_delivery, timeline, note)
               VALUES (?, ?, 'প্রক্রিয়াধীন', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Steadfast Express', ?, ?, ?, ?)`,
            ).bind(
              orderId, dateText, subtotal, discount, shipping, total, couponRow?.code || null,
              customerName, phone, customerEmail, customerAddress,
              division, district, upazila, unionName,
              area, paymentMethod,
              paymentMethod !== "cod" ? (paymentMethod === "card" ? paymentNumber : normalizeBdPhone(paymentNumber)) : "",
              paymentMethod !== "cod" ? paymentTrxId : "",
              `SF-BD-${894200 + nextNum}`, area === "dhaka" ? "২৪–৪৮ ঘণ্টা (ঢাকার ভেতরে)" : "২–৪ কর্মদিবস (ঢাকার বাইরে)", timeline, customerNote,
            ).run();
            inserted = true;
            break;
          } catch (insErr: any) {
            if (String(insErr?.message || "").includes("UNIQUE") && attempt < 5) {
              const latest = await db
                .prepare("SELECT MAX(CAST(SUBSTR(id, 5) AS INTEGER)) AS maxId FROM orders WHERE id GLOB 'ORD-[0-9]*'")
                .first<{ maxId: number | null }>();
              nextNum = Math.max(nextNum + 1, (Number(latest?.maxId) || 1042) + 1);
              continue;
            }
            throw insErr;
          }
        }
        if (!inserted) {
          return json({ error: "অর্ডার তৈরি করতে সমস্যা হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন।" }, 503);
        }

        for (const it of resolvedItems) {
          await db.prepare("INSERT INTO order_items (order_id, product_id, name, variant_label, quantity, unit_price, thumbnail) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .bind(orderId, it.productId, it.name, it.variantLabel, it.quantity, it.unitPrice, it.thumbnail).run();
        }
        const saved = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId).first();
        const { results: savedItems } = await db
          .prepare("SELECT * FROM order_items WHERE order_id = ?")
          .bind(orderId)
          .all();
        return json({ ok: true, id: orderId, order: formatOrder(saved, savedItems || resolvedItems) }, 201);
      }

      const ordMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
      if (ordMatch && method === "GET") {
        const staffUser = await resolveAdminUser(request, env);
        const canReadOrders = hasPermission(staffUser, "orders:read");
        const queryPhone = url.searchParams.get("phone") || "";
        if (!canReadOrders && !queryPhone.trim()) return json({ error: "Phone verification required" }, 401);
        const order = await db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").bind(ordMatch[1]).first<any>();
        if (!order) return json({ error: "Order not found" }, 404);
        if (!canReadOrders && normalizeBdPhone(queryPhone) !== normalizeBdPhone(order.customer_phone)) {
          return json({ error: "Phone number does not match this order" }, 403);
        }
        const { results: items } = await db.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(order.id).all();
        return json(formatOrder(order, items || []));
      }

      if (ordMatch && method === "PATCH") {
        const auth = await requirePerm(request, env, "orders:write");
        if (auth.error) return auth.error;
        const order = await db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").bind(ordMatch[1]).first<any>();
        if (!order) return json({ error: "Order not found" }, 404);
        const b: any = await request.json().catch(() => ({}));
        const validStatuses = new Set(["প্রক্রিয়াধীন", "পাঠানো হয়েছে", "ডেলিভারি সম্পন্ন", "বাতিল"]);
        const nextStatus = b.status && validStatuses.has(b.status) ? b.status : order.status;
        const nextCourier = b.courier !== undefined ? String(b.courier).trim().slice(0, 80) : order.courier;
        const nextTracking = b.trackingCode !== undefined ? String(b.trackingCode).trim().slice(0, 80) : order.tracking_code;
        const nextEta = b.estimatedDelivery !== undefined ? String(b.estimatedDelivery).trim().slice(0, 100) : order.estimated_delivery;
        const nowTime = new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" });
        const dateText = order.order_date;
        let timeline: any[] = [];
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
        await db.prepare("UPDATE orders SET status=?, courier=?, tracking_code=?, estimated_delivery=?, timeline=? WHERE id=?")
          .bind(nextStatus, nextCourier, nextTracking, nextEta, JSON.stringify(timeline), order.id).run();
        const updated = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(order.id).first();
        const { results: items } = await db.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(order.id).all();
        return json(formatOrder(updated, items || []));
      }

      const cancelMatch = pathname.match(/^\/api\/orders\/([^/]+)\/cancel$/);
      if (cancelMatch && method === "PATCH") {
        const order = await db.prepare("SELECT * FROM orders WHERE UPPER(id) = UPPER(?)").bind(cancelMatch[1]).first<any>();
        if (!order) return json({ error: "Order not found" }, 404);
        const staffUser = await resolveAdminUser(request, env);
        const canWriteOrders = hasPermission(staffUser, "orders:write");
        const b: any = await request.json().catch(() => ({}));
        if (!canWriteOrders && normalizeBdPhone(b.phone || url.searchParams.get("phone")) !== normalizeBdPhone(order.customer_phone)) {
          return json({ error: "Phone verification failed" }, 403);
        }
        if (order.status !== "প্রক্রিয়াধীন") return json({ error: "শুধুমাত্র প্রক্রিয়াধীন অর্ডার বাতিল করা যাবে" }, 409);
        await db.prepare("UPDATE orders SET status = 'বাতিল' WHERE id = ?").bind(order.id).run();
        return json({ ok: true, id: order.id, status: "বাতিল" });
      }

      // Contact
      if (pathname === "/api/contact" && method === "POST") {
        const b: any = await request.json().catch(() => ({}));
        const name = String(b.name ?? "").trim();
        const phone = normalizeBdPhone(b.phone ?? "");
        const email = String(b.email ?? "").trim();
        const subject = String(b.subject ?? "সাধারণ জিজ্ঞাসা").trim() || "সাধারণ জিজ্ঞাসা";
        const message = String(b.message ?? "").trim();
        if (!name || name.length > 120) return json({ error: "অনুগ্রহ করে আপনার নাম লিখুন (সর্বোচ্চ ১২০ অক্ষর)।" }, 400);
        if (!isValidBdPhone(phone)) return json({ error: "অনুগ্রহ করে সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন (01XXXXXXXXX)।" }, 400);
        if (email && !isValidEmail(email)) return json({ error: "অনুগ্রহ করে সঠিক ইমেইল ঠিকানা লিখুন।" }, 400);
        if (subject.length > 200) return json({ error: "বিষয় সর্বোচ্চ ২০০ অক্ষরের মধ্যে হতে হবে।" }, 400);
        if (!message || message.length > 2000) return json({ error: "অনুগ্রহ করে বার্তা লিখুন (সর্বোচ্চ ২০০০ অক্ষর)।" }, 400);
        const res = await db.prepare("INSERT INTO contact_messages (name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?)")
          .bind(name, phone, email, subject, message).run();
        return json({ ok: true, id: res.meta.last_row_id }, 201);
      }
      if (pathname === "/api/contact" && method === "GET") {
        const auth = await requirePerm(request, env, "inbox:read");
        if (auth.error) return auth.error;
        const { results } = await db.prepare("SELECT * FROM contact_messages ORDER BY id DESC").all<any>();
        return json((results || []).map((r) => ({ ...r, is_read: Boolean(r.is_read) })));
      }
      const contactMatch = pathname.match(/^\/api\/contact\/(\d+)$/);
      if (contactMatch) {
        const auth = await requirePerm(request, env, "inbox:write");
        if (auth.error) return auth.error;
        const cid = Number(contactMatch[1]);
        if (method === "PATCH") {
          const b: any = await request.json().catch(() => ({}));
          const up = await db.prepare("UPDATE contact_messages SET is_read = ? WHERE id = ?").bind(b.is_read ? 1 : 0, cid).run();
          if (!up.meta.changes) return json({ error: "Message not found" }, 404);
          return json({ ok: true, id: cid, is_read: Boolean(b.is_read) });
        }
        if (method === "DELETE") {
          const del = await db.prepare("DELETE FROM contact_messages WHERE id = ?").bind(cid).run();
          if (!del.meta.changes) return json({ error: "Message not found" }, 404);
          return json({ ok: true });
        }
      }

      // Admin Auth: Username/Password Login, Verify, Change Password
      if (pathname === "/api/admin/login" && method === "POST") {
        const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "worker";
        const now = Date.now();
        if (loginAttempts.size > 500) {
          for (const [k, v] of loginAttempts) {
            if (now > v.resetAt) loginAttempts.delete(k);
          }
        }
        const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + 60_000 };
        if (now > entry.resetAt) {
          entry.count = 0;
          entry.resetAt = now + 60_000;
        }
        if (entry.count >= 15) {
          return json({ error: "অনেকবার ভুল চেষ্টা করা হয়েছে। ১ মিনিট পর আবার চেষ্টা করুন।" }, 429);
        }

        const b: any = await request.json().catch(() => ({}));
        const username = normalizeUsername(b.username);
        const password = String(b.password ?? "");
        if (!username || !password) {
          return json({ error: "ইউজারনেম এবং পাসওয়ার্ড উভয়ই লিখুন।" }, 400);
        }

        let user = await db.prepare("SELECT * FROM admin_users WHERE username = ?").bind(username).first<any>();
        if (!user && username === "admin") {
          const cnt = await db.prepare("SELECT COUNT(*) AS c FROM admin_users").first<{ c: number }>();
          const bootstrapPw = String(env.ADMIN_INITIAL_PASSWORD || env.ADMIN_PASSWORD || env.ADMIN_API_KEY || "").trim();
          if ((cnt?.c || 0) === 0 && bootstrapPw.length >= 8 && bootstrapPw !== DEV_FALLBACK_SECRET && timingSafeEqualStr(password, bootstrapPw)) {
            const { salt, hash } = await hashPassword(bootstrapPw);
            await db.prepare(
              "INSERT OR IGNORE INTO admin_users (username, full_name, role, password_hash, password_salt, active) VALUES ('admin', 'সুপার অ্যাডমিন', 'admin', ?, ?, 1)",
            ).bind(hash, salt).run();
            user = await db.prepare("SELECT * FROM admin_users WHERE username = ?").bind("admin").first<any>();
          }
        }
        if (!user || !(await verifyPassword(password, user.password_salt, user.password_hash))) {
          entry.count += 1;
          loginAttempts.set(ip, entry);
          return json({ error: "ভুল ইউজারনেম বা পাসওয়ার্ড।" }, 401);
        }
        if (user.active !== 1) {
          return json({ error: "আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।" }, 403);
        }

        loginAttempts.delete(ip);
        await db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").bind(user.id).run();
        const issued = await issueToken(env, user);
        return json({
          ok: true,
          ...issued,
          user: {
            id: user.id,
            username: user.username,
            fullName: user.full_name,
            role: user.role,
            permissions: getPermissionsForRole(user.role),
          },
        });
      }

      if (pathname === "/api/admin/verify" && method === "GET") {
        const auth = await requirePerm(request, env);
        if (auth.error) return auth.error;
        return json({ ok: true, user: auth.user });
      }

      if (pathname === "/api/admin/change-password" && method === "POST") {
        const auth = await requirePerm(request, env);
        if (auth.error) return auth.error;
        if (auth.user.isSystemKey) {
          return json({ error: "সিস্টেম কী দিয়ে পাসওয়ার্ড পরিবর্তন করা যাবে না।" }, 400);
        }
        const b: any = await request.json().catch(() => ({}));
        const currentPassword = String(b.currentPassword ?? "");
        const newPassword = String(b.newPassword ?? "");
        if (!currentPassword || !newPassword) {
          return json({ error: "বর্তমান এবং নতুন পাসওয়ার্ড লিখুন।" }, 400);
        }
        if (newPassword.length < 6 || newPassword.length > 128) {
          return json({ error: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" }, 400);
        }
        const row = await db.prepare("SELECT id, password_hash, password_salt FROM admin_users WHERE id = ?")
          .bind(auth.user.id).first<any>();
        if (!row || !(await verifyPassword(currentPassword, row.password_salt, row.password_hash))) {
          return json({ error: "বর্তমান পাসওয়ার্ড সঠিক নয়।" }, 401);
        }
        const { salt, hash } = await hashPassword(newPassword);
        await db.prepare("UPDATE admin_users SET password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?")
          .bind(hash, salt, row.id).run();
        return json({ ok: true, message: "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!" });
      }

      // Staff Management (admin only -> staff:manage)
      if (pathname === "/api/admin/staff" && method === "GET") {
        const auth = await requirePerm(request, env, "staff:manage");
        if (auth.error) return auth.error;
        const { results } = await db.prepare(
          "SELECT id, username, full_name, role, active, last_login_at, created_at, updated_at FROM admin_users ORDER BY id ASC",
        ).all<any>();
        return json((results || []).map(formatStaffRow));
      }

      if (pathname === "/api/admin/staff" && method === "POST") {
        const auth = await requirePerm(request, env, "staff:manage");
        if (auth.error) return auth.error;
        const b: any = await request.json().catch(() => ({}));
        const username = normalizeUsername(b.username);
        const fullName = String(b.fullName ?? b.full_name ?? "").trim();
        const role = String(b.role ?? "").trim();
        const password = String(b.password ?? "");
        const active = b.active === false ? 0 : 1;

        if (!isValidUsername(username)) {
          return json({ error: "ইউজারনেম ৩–৩২ অক্ষরের ইংরেজি অক্ষর, সংখ্যা বা _ . - হতে হবে।" }, 400);
        }
        if (!fullName || fullName.length > 80) {
          return json({ error: "সঠিক পূর্ণ নাম লিখুন (সর্বোচ্চ ৮০ অক্ষর)।" }, 400);
        }
        if (!VALID_ROLES.includes(role as AdminRole)) {
          return json({ error: "সঠিক রোল নির্বাচন করুন (admin, manager, moderator, cashier)।" }, 400);
        }
        if (password.length < 6 || password.length > 128) {
          return json({ error: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" }, 400);
        }

        const existing = await db.prepare("SELECT id FROM admin_users WHERE username = ?").bind(username).first();
        if (existing) {
          return json({ error: "এই ইউজারনেমটি আগে থেকেই ব্যবহৃত হচ্ছে।" }, 409);
        }

        const { salt, hash } = await hashPassword(password);
        const res = await db.prepare(
          "INSERT INTO admin_users (username, full_name, role, password_hash, password_salt, active) VALUES (?, ?, ?, ?, ?, ?)",
        ).bind(username, fullName, role, hash, salt, active).run();
        const created = await db.prepare(
          "SELECT id, username, full_name, role, active, last_login_at, created_at, updated_at FROM admin_users WHERE id = ?",
        ).bind(res.meta.last_row_id).first();
        return json(formatStaffRow(created), 201);
      }

      const staffMatch = pathname.match(/^\/api\/admin\/staff\/(\d+)$/);
      if (staffMatch) {
        const auth = await requirePerm(request, env, "staff:manage");
        if (auth.error) return auth.error;
        const targetId = Number(staffMatch[1]);
        const existing = await db.prepare("SELECT * FROM admin_users WHERE id = ?").bind(targetId).first<any>();
        if (!existing) return json({ error: "স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।" }, 404);

        if (method === "PATCH") {
          const b: any = await request.json().catch(() => ({}));
          const nextFullName =
            b.fullName !== undefined || b.full_name !== undefined
              ? String(b.fullName ?? b.full_name ?? "").trim()
              : existing.full_name;
          const nextRole = b.role !== undefined ? String(b.role).trim() : existing.role;
          const nextActive = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;
          const nextPassword = b.password !== undefined ? String(b.password) : "";

          if (!nextFullName || nextFullName.length > 80) return json({ error: "সঠিক পূর্ণ নাম লিখুন।" }, 400);
          if (!VALID_ROLES.includes(nextRole as AdminRole)) return json({ error: "অবৈধ রোল।" }, 400);
          if (nextPassword && (nextPassword.length < 6 || nextPassword.length > 128)) {
            return json({ error: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" }, 400);
          }
          if (auth.user.id === targetId && nextActive === 0) {
            return json({ error: "নিজের অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।" }, 400);
          }
          if (existing.role === "admin" && existing.active === 1 && (nextRole !== "admin" || nextActive === 0)) {
            const cnt = await db.prepare("SELECT COUNT(*) AS c FROM admin_users WHERE role = 'admin' AND active = 1").first<{ c: number }>();
            if ((cnt?.c || 0) <= 1) {
              return json({ error: "সিস্টেমে অন্তত একজন সক্রিয় Admin থাকা আবশ্যক।" }, 409);
            }
          }

          if (nextPassword) {
            const { salt, hash } = await hashPassword(nextPassword);
            await db.prepare(
              "UPDATE admin_users SET full_name = ?, role = ?, active = ?, password_hash = ?, password_salt = ?, updated_at = datetime('now') WHERE id = ?",
            ).bind(nextFullName, nextRole, nextActive, hash, salt, targetId).run();
          } else {
            await db.prepare(
              "UPDATE admin_users SET full_name = ?, role = ?, active = ?, updated_at = datetime('now') WHERE id = ?",
            ).bind(nextFullName, nextRole, nextActive, targetId).run();
          }
          const updated = await db.prepare(
            "SELECT id, username, full_name, role, active, last_login_at, created_at, updated_at FROM admin_users WHERE id = ?",
          ).bind(targetId).first();
          return json(formatStaffRow(updated));
        }

        if (method === "DELETE") {
          if (auth.user.id === targetId) return json({ error: "নিজের অ্যাকাউন্ট রিমুভ করা যাবে না।" }, 400);
          if (existing.role === "admin" && existing.active === 1) {
            const cnt = await db.prepare("SELECT COUNT(*) AS c FROM admin_users WHERE role = 'admin' AND active = 1").first<{ c: number }>();
            if ((cnt?.c || 0) <= 1) {
              return json({ error: "সর্বশেষ সক্রিয় Admin অ্যাকাউন্ট রিমুভ করা যাবে না।" }, 409);
            }
          }
          await db.prepare("DELETE FROM admin_users WHERE id = ?").bind(targetId).run();
          return json({ ok: true, id: targetId });
        }
      }

      // Categories
      if (pathname === "/api/admin/categories" && method === "GET") {
        const { results } = await db.prepare("SELECT * FROM categories ORDER BY sort_order ASC, name ASC").all<any>();
        return json((results || []).map((c) => ({ ...c, active: Boolean(c.active) })));
      }
      if (pathname === "/api/admin/categories" && method === "POST") {
        const auth = await requirePerm(request, env, "categories:write");
        if (auth.error) return auth.error;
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
        const auth = await requirePerm(request, env, "categories:write");
        if (auth.error) return auth.error;
        const slug = catMatch[1];
        if (method === "DELETE") {
          await db.prepare("DELETE FROM categories WHERE slug = ?").bind(slug).run();
          return json({ ok: true });
        }
        if (method === "PATCH") {
          const ex = await db.prepare("SELECT * FROM categories WHERE slug = ?").bind(slug).first<any>();
          if (!ex) return json({ error: "Category not found" }, 404);
          const b: any = await request.json().catch(() => ({}));
          const name = String(b.name ?? ex.name).trim();
          if (!name) return json({ error: "ক্যাটাগরির নাম খালি রাখা যাবে না।" }, 400);
          const icon = String(b.icon ?? ex.icon).trim() || "Leaf";
          const sortOrder = b.sort_order !== undefined ? Number(b.sort_order) : ex.sort_order;
          const active = b.active === undefined ? ex.active : b.active ? 1 : 0;
          await db.prepare("UPDATE categories SET name=?, icon=?, sort_order=?, active=? WHERE slug=?")
            .bind(name, icon, sortOrder, active, slug).run();
          const updated = await db.prepare("SELECT * FROM categories WHERE slug = ?").bind(slug).first<any>();
          return json({ ...updated, active: Boolean(updated?.active) });
        }
      }

      // Settings (GET public, PUT admin/manager)
      if (pathname === "/api/admin/settings" && method === "GET") {
        return json(await getSettings(db));
      }
      const setMatch = pathname.match(/^\/api\/admin\/settings\/([^/]+)$/);
      if (setMatch && method === "PUT") {
        const auth = await requirePerm(request, env, "settings:write");
        if (auth.error) return auth.error;
        const allowedKeys = new Set(["brand", "hero", "trustBadges", "promo", "delivery", "about"]);
        if (!allowedKeys.has(setMatch[1])) return json({ error: "Invalid settings key" }, 400);
        const b: any = await request.json().catch(() => ({}));
        let val = b?.value ?? b;
        if (!val || typeof val !== "object") return json({ error: "Settings payload must be an object or array" }, 400);
        if (setMatch[1] === "delivery" && !Array.isArray(val)) {
          val = {
            ...val,
            insideDhakaFee: Math.max(0, Math.round(Number(val.insideDhakaFee ?? 60) || 0)),
            outsideDhakaFee: Math.max(0, Math.round(Number(val.outsideDhakaFee ?? 120) || 0)),
            freeShippingThreshold: Math.max(0, Math.round(Number(val.freeShippingThreshold ?? 1500) || 0)),
          };
        }
        await db.prepare("INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=datetime('now')")
          .bind(setMatch[1], JSON.stringify(val)).run();
        return json({ ok: true, settings: await getSettings(db) });
      }

      if (pathname === "/api/admin/analytics" && method === "GET") {
        const auth = await requirePerm(request, env, "analytics:read");
        if (auth.error) return auth.error;
        const oStats = await db.prepare("SELECT COUNT(*) AS totalOrders, COALESCE(SUM(CASE WHEN status!='বাতিল' THEN total ELSE 0 END),0) AS totalRevenue, COALESCE(SUM(CASE WHEN status='প্রক্রিয়াধীন' THEN 1 ELSE 0 END),0) AS pendingOrders, COALESCE(SUM(CASE WHEN status='পাঠানো হয়েছে' THEN 1 ELSE 0 END),0) AS shippedOrders, COALESCE(SUM(CASE WHEN status='ডেলিভারি সম্পন্ন' THEN 1 ELSE 0 END),0) AS deliveredOrders, COALESCE(SUM(CASE WHEN status='বাতিল' THEN 1 ELSE 0 END),0) AS cancelledOrders FROM orders").first();
        const pStats = await db.prepare("SELECT COUNT(*) AS totalProducts, COALESCE(SUM(CASE WHEN in_stock=0 THEN 1 ELSE 0 END),0) AS outOfStockCount, COALESCE(SUM(CASE WHEN on_sale=1 THEN 1 ELSE 0 END),0) AS onSaleCount FROM products").first();
        const unread = await db.prepare("SELECT COUNT(*) AS c FROM contact_messages WHERE is_read=0").first<{ c: number }>();
        const activeCp = await db.prepare("SELECT COUNT(*) AS c FROM coupons WHERE active=1").first<{ c: number }>();
        const { results: topProducts } = await db.prepare("SELECT oi.product_id AS productId, oi.name, SUM(oi.quantity) AS unitsSold, SUM(oi.quantity*oi.unit_price) AS revenue FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status!='বাতিল' GROUP BY oi.product_id, oi.name ORDER BY unitsSold DESC LIMIT 5").all();
        const { results: categoryBreakdown } = await db.prepare("SELECT category_name AS name, category_slug AS slug, COUNT(*) AS count FROM products GROUP BY category_slug, category_name ORDER BY count DESC").all();
        return json({ ...oStats, ...pStats, unreadMessages: unread?.c || 0, activeCoupons: activeCp?.c || 0, topProducts: topProducts || [], categoryBreakdown: categoryBreakdown || [] });
      }

      if (pathname === "/api/admin/coupons" && method === "GET") {
        const auth = await requirePerm(request, env, "coupons:read");
        if (auth.error) return auth.error;
        const { results } = await db.prepare("SELECT * FROM coupons ORDER BY code ASC").all<any>();
        return json((results || []).map((c) => ({ ...c, active: Boolean(c.active) })));
      }
      if (pathname === "/api/admin/coupons" && method === "POST") {
        const auth = await requirePerm(request, env, "coupons:write");
        if (auth.error) return auth.error;
        const b: any = await request.json().catch(() => ({}));
        const code = String(b.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
        const type = b.type === "free_shipping" ? "free_shipping" : "percent";
        const value = type === "free_shipping" ? 0 : Math.min(100, Math.max(0, Math.round(Number(b.value) || 0)));
        if (!code) return json({ error: "সঠিক কুপন কোড লিখুন (যেমন: EID15)।" }, 400);
        if (type === "percent" && value <= 0) return json({ error: "ছাড়ের শতাংশ ১ থেকে ১০০-এর মধ্যে দিন।" }, 400);
        await db.prepare("INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, 1) ON CONFLICT(code) DO UPDATE SET type=excluded.type, value=excluded.value, active=1")
          .bind(code, type, value).run();
        return json({ code, type, value, active: true }, 201);
      }
      const cpMatch = pathname.match(/^\/api\/admin\/coupons\/([^/]+)$/);
      if (cpMatch) {
        const auth = await requirePerm(request, env, "coupons:write");
        if (auth.error) return auth.error;
        const code = cpMatch[1].toUpperCase();
        if (method === "PATCH") {
          const existing = await db.prepare("SELECT * FROM coupons WHERE code = ?").bind(code).first<any>();
          if (!existing) return json({ error: "Coupon not found" }, 404);
          const b: any = await request.json().catch(() => ({}));
          const active = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;
          await db.prepare("UPDATE coupons SET active=? WHERE code=?").bind(active, code).run();
          return json({ ...existing, active: Boolean(active) });
        }
        if (method === "DELETE") {
          await db.prepare("DELETE FROM coupons WHERE code=?").bind(code).run();
          return json({ ok: true, code });
        }
      }

      if (pathname === "/api/admin/reviews" && method === "GET") {
        const auth = await requirePerm(request, env, "reviews:read");
        if (auth.error) return auth.error;
        const { results } = await db.prepare("SELECT r.id, r.product_id AS productId, p.name AS productName, r.author, r.location, r.review_date AS date, r.comment, r.rating, r.verified FROM reviews r JOIN products p ON p.id=r.product_id ORDER BY r.id DESC").all<any>();
        return json((results || []).map((r) => ({ ...r, verified: Boolean(r.verified) })));
      }

      if (pathname === "/api/admin/media" && method === "GET") {
        const auth = await requirePerm(request, env, "media:read");
        if (auth.error) return auth.error;
        const { results } = await db.prepare("SELECT * FROM media_assets ORDER BY id DESC").all<any>();
        const builtin = [
          "shuddho-aarong-ghee.jpg",
          "shuddho-acme-ghee.jpg",
          "shuddho-acure-ghee.jpg",
          "shuddho-almonds.jpg",
          "shuddho-ashol-ghee.jpg",
          "shuddho-biryani-2.jpg",
          "shuddho-cashews.jpg",
          "shuddho-chia-1.jpg",
          "shuddho-chia-2.jpg",
          "shuddho-deshi-ghee.jpg",
          "shuddho-flaxseed-oil.jpg",
          "shuddho-ghee.jpg",
          "shuddho-honey-roasted-almonds.jpg",
          "shuddho-honey.jpg",
          "shuddho-kalmi-dates.jpg",
          "shuddho-kd-herbal-tea.jpg",
          "shuddho-khurma-dates.jpg",
          "shuddho-lafz-serum.jpg",
          "shuddho-malai-ghee.jpg",
          "shuddho-marula-oil.jpg",
          "shuddho-milkvita-ghee.jpg",
          "shuddho-moringa-tea.jpg",
          "shuddho-mustard-oil.jpg",
          "shuddho-natural-honey.jpg",
          "shuddho-rose-oil.jpg",
          "shuddho-sesame-oil.jpg",
          "shuddho-shan-biryani.jpg",
          "shuddho-soybean-oil.jpg",
          "shuddho-tea.jpg",
        ].map((f) => ({ id: f, filename: f, url: `/images/hd/${f}`, source: "builtin" }));
        return json({ uploaded: (results || []).map((u) => ({ ...u, source: "uploaded" })), builtin });
      }

      if (pathname === "/api/admin/upload" && method === "POST") {
        const auth = await requirePerm(request, env, "media:write");
        if (auth.error) return auth.error;
        const b: any = await request.json().catch(() => ({}));
        if (typeof b.dataUrl !== "string") {
          return json({ error: "বৈধ ছবি (PNG/JPG/WEBP) নির্বাচন করুন।" }, 400);
        }
        const match = b.dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return json({ error: "সমর্থিত ফরম্যাট: PNG, JPG, WEBP" }, 400);
        }
        const approxBytes = Math.floor((match[2].length * 3) / 4);
        if (approxBytes > 1.5 * 1024 * 1024) {
          return json({ error: "D1 ডাটাবেসে ছবির সাইজ সর্বোচ্চ ১.৫ মেগাবাইট হতে পারবে।" }, 400);
        }
        const filename = String(b.filename || `img-${Date.now()}.${match[1] === "jpeg" ? "jpg" : match[1]}`);
        await db.prepare("INSERT INTO media_assets (filename, url, size) VALUES (?, ?, ?)").bind(filename, b.dataUrl, approxBytes).run();
        return json({ ok: true, filename, url: b.dataUrl, size: approxBytes }, 201);
      }

      if (pathname === "/api/admin/backup" && method === "GET") {
        const auth = await requirePerm(request, env, "backup:read");
        if (auth.error) return auth.error;
        const products = (await db.prepare("SELECT * FROM products ORDER BY id DESC").all()).results;
        const categories = (await db.prepare("SELECT * FROM categories ORDER BY sort_order ASC").all()).results;
        const coupons = (await db.prepare("SELECT * FROM coupons ORDER BY code ASC").all()).results;
        const orders = (await db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all()).results;
        const settings = await getSettings(db);
        return json({ exportedAt: new Date().toISOString(), brand: "শুদ্ধ বাজার", products, categories, coupons, orders, settings });
      }

      if (pathname === "/api/admin/restore" && method === "POST") {
        const auth = await requirePerm(request, env, "backup:write");
        if (auth.error) return auth.error;
        const b: any = await request.json().catch(() => ({}));
        if (Array.isArray(b.categories)) {
          for (const c of b.categories) {
            if (c?.slug && c?.name) {
              await db.prepare(
                "INSERT INTO categories (slug, name, icon, sort_order, active) VALUES (?, ?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET name=excluded.name, icon=excluded.icon, sort_order=excluded.sort_order, active=excluded.active",
              ).bind(String(c.slug), String(c.name), String(c.icon || "Leaf"), Number(c.sort_order || 1), c.active ? 1 : 0).run();
            }
          }
        }
        if (Array.isArray(b.coupons)) {
          for (const cp of b.coupons) {
            if (cp?.code) {
              await db.prepare(
                "INSERT INTO coupons (code, type, value, active) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO UPDATE SET type=excluded.type, value=excluded.value, active=excluded.active",
              ).bind(String(cp.code).toUpperCase(), cp.type === "free_shipping" ? "free_shipping" : "percent", Number(cp.value || 0), cp.active ? 1 : 0).run();
            }
          }
        }
        if (b.settings && typeof b.settings === "object") {
          for (const key of ["brand", "hero", "trustBadges", "promo", "delivery", "about"]) {
            if (b.settings[key] !== undefined) {
              await db.prepare("INSERT INTO site_settings (key, value_json, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=datetime('now')")
                .bind(key, JSON.stringify(b.settings[key])).run();
            }
          }
        }
        return json({ ok: true, settings: await getSettings(db) });
      }

      if (pathname === "/api/admin/reset-orders" && method === "POST") {
        const auth = await requirePerm(request, env, "backup:write");
        if (auth.error) return auth.error;
        if (auth.user.isSystemKey) {
          return json({ error: "সিস্টেম কী দিয়ে অর্ডার রিসেট করা যাবে না। সুপার অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।" }, 400);
        }
        const b: any = await request.json().catch(() => ({}));
        const confirmText = String(b.confirmText ?? "").trim();
        const password = String(b.password ?? "");
        if (confirmText !== "RESET") {
          return json({ error: "রিসেট নিশ্চিত করতে ঠিক RESET লিখুন।" }, 400);
        }
        if (!password) {
          return json({ error: "আপনার বর্তমান সুপার অ্যাডমিন পাসওয়ার্ড লিখুন।" }, 400);
        }
        const row = await db
          .prepare("SELECT id, active, password_hash, password_salt FROM admin_users WHERE id = ?")
          .bind(auth.user.id)
          .first<any>();
        if (!row || !row.active || !(await verifyPassword(password, row.password_salt, row.password_hash))) {
          return json({ error: "বর্তমান অ্যাডমিন পাসওয়ার্ড সঠিক নয়।" }, 401);
        }
        const [, ordersDel] = await db.batch([
          db.prepare("DELETE FROM order_items"),
          db.prepare("DELETE FROM orders"),
        ]);
        const deletedOrders = Number(ordersDel?.meta?.changes ?? 0);
        return json({
          ok: true,
          deletedOrders,
          message: `মোট ${deletedOrders}টি অর্ডার ও বিক্রির হিসাব রিসেট হয়েছে।`,
        });
      }

      return json({ error: "Not found" }, 404);
    } catch (err: any) {
      return json({ error: err?.message || "Internal server error" }, 500);
    }
  },
};
