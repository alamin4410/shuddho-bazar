import crypto from "node:crypto";
import { db } from "../db/database.js";
import { getPermissionsForRole, hasPermission } from "../utils/rbac.js";

export function getAdminKey() {
  return process.env.ADMIN_API_KEY || "shuddho-admin-dev";
}

export function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || getAdminKey();
}

function getTokenSecret() {
  return process.env.ADMIN_TOKEN_SECRET || getAdminKey();
}

export function issueAdminToken(user, ttlMs = 24 * 60 * 60 * 1000) {
  const payload = {
    sub: user.id,
    username: user.username,
    role: user.role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(encoded)
    .digest("base64url");
  return { token: `${encoded}.${sig}`, expiresAt: payload.exp };
}

export function verifyTokenPayload(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload || Number(payload.exp) <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function resolveAdminUser(req) {
  const keyHeader = req.get("X-Admin-Key");
  if (keyHeader && keyHeader === getAdminKey()) {
    return {
      id: 0,
      username: "system",
      fullName: "System Admin",
      role: "admin",
      isSystemKey: true,
      permissions: getPermissionsForRole("admin"),
    };
  }

  const auth = req.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  const payload = verifyTokenPayload(token);
  if (!payload || !Number.isInteger(Number(payload.sub))) return null;

  const user = db
    .prepare("SELECT id, username, full_name, role, active FROM admin_users WHERE id = ?")
    .get(Number(payload.sub));
  if (!user || user.active !== 1) return null;

  return {
    id: user.id,
    username: user.username,
    fullName: user.full_name,
    role: user.role,
    isSystemKey: false,
    permissions: getPermissionsForRole(user.role),
  };
}

export function isAdminRequest(req) {
  return Boolean(resolveAdminUser(req));
}

export function requireAuth(req, res, next) {
  const user = resolveAdminUser(req);
  if (!user) {
    return res.status(401).json({ error: "অ্যাডমিন অনুমোদন প্রয়োজন (Unauthorized)" });
  }
  req.adminUser = user;
  next();
}

export function requirePermission(permission) {
  return (req, res, next) => {
    const user = resolveAdminUser(req);
    if (!user) {
      return res.status(401).json({ error: "অ্যাডমিন অনুমোদন প্রয়োজন (Unauthorized)" });
    }
    if (!hasPermission(user, permission)) {
      return res.status(403).json({ error: "আপনার এই কাজের অনুমতি নেই (Forbidden)" });
    }
    req.adminUser = user;
    next();
  };
}

export const requireAdmin = requireAuth;
