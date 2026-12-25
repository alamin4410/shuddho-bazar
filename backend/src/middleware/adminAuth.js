import crypto from "node:crypto";

export function getAdminKey() {
  return process.env.ADMIN_API_KEY || "shuddho-admin-dev";
}

export function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || getAdminKey();
}

function getTokenSecret() {
  return process.env.ADMIN_TOKEN_SECRET || getAdminKey();
}

export function issueAdminToken(ttlMs = 24 * 60 * 60 * 1000) {
  const payload = {
    role: "admin",
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(encoded)
    .digest("base64url");
  return { token: `${encoded}.${sig}`, expiresAt: payload.exp };
}

export function verifyAdminToken(token) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return payload?.role === "admin" && Number(payload?.exp) > Date.now();
  } catch {
    return false;
  }
}

export function isAdminRequest(req) {
  const keyHeader = req.get("X-Admin-Key");
  if (keyHeader && keyHeader === getAdminKey()) return true;

  const auth = req.get("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (verifyAdminToken(token)) return true;
  }
  return false;
}

export function requireAdmin(req, res, next) {
  if (!isAdminRequest(req)) {
    return res.status(401).json({ error: "অ্যাডমিন অনুমোদন প্রয়োজন (Unauthorized)" });
  }
  next();
}
