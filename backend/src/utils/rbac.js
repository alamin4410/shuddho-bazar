import crypto from "node:crypto";

export const VALID_ROLES = ["admin", "manager", "moderator", "cashier"];

export const ROLE_PERMISSIONS = {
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

export const PBKDF2_ITERATIONS = 100_000;

export function getPermissionsForRole(role) {
  return ROLE_PERMISSIONS[role] ? [...ROLE_PERMISSIONS[role]] : [];
}

export function hasPermission(user, permission) {
  if (!user || !user.role) return false;
  const perms = ROLE_PERMISSIONS[user.role];
  return Array.isArray(perms) && perms.includes(permission);
}

export function isValidUsername(raw) {
  return /^[a-z0-9_.-]{3,32}$/.test(String(raw ?? "").trim().toLowerCase());
}

export function normalizeUsername(raw) {
  return String(raw ?? "").trim().toLowerCase();
}

export function hashPassword(password, existingSalt = null) {
  const saltBuf = existingSalt
    ? Buffer.from(existingSalt, "base64url")
    : crypto.randomBytes(16);
  const salt = saltBuf.toString("base64url");
  const hash = crypto
    .pbkdf2Sync(String(password), saltBuf, PBKDF2_ITERATIONS, 32, "sha256")
    .toString("base64url");
  return { salt, hash };
}

export function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  try {
    const saltBuf = Buffer.from(salt, "base64url");
    const actualBuf = crypto.pbkdf2Sync(String(password), saltBuf, PBKDF2_ITERATIONS, 32, "sha256");
    const expectedBuf = Buffer.from(expectedHash, "base64url");
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}
