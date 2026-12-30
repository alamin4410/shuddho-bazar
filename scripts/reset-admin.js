import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadEnvFiles } from "../apps/api/src/utils/env.js";
import { db } from "../apps/api/src/db/database.js";
import { hashPassword, isValidUsername, normalizeUsername } from "../apps/api/src/utils/rbac.js";

loadEnvFiles();

const isRemote = process.argv.includes("--remote");
const username = normalizeUsername(process.env.ADMIN_USERNAME || "admin");
const newPassword = String(process.env.NEW_ADMIN_PASSWORD || process.env.ADMIN_INITIAL_PASSWORD || "").trim();

if (!isValidUsername(username)) {
  console.error("Error: valid ADMIN_USERNAME (3-32 chars [a-z0-9_.-]) is required.");
  process.exit(1);
}
if (newPassword.length < 6 || newPassword.length > 128) {
  console.error("Error: set NEW_ADMIN_PASSWORD (6-128 chars) or ADMIN_INITIAL_PASSWORD in .env.");
  process.exit(1);
}

const { salt, hash } = hashPassword(newPassword);

if (isRemote) {
  const esc = (s) => String(s).replace(/'/g, "''");
  const sql = `
    INSERT INTO admin_users (username, full_name, role, password_hash, password_salt, active)
    VALUES ('${esc(username)}', 'সুপার অ্যাডমিন', 'admin', '${esc(hash)}', '${esc(salt)}', 1)
    ON CONFLICT(username) DO UPDATE SET
      password_hash = excluded.password_hash,
      password_salt = excluded.password_salt,
      active = 1,
      updated_at = datetime('now');
  `;
  const tmpFile = path.join(os.tmpdir(), `shuddho-reset-${Date.now()}.sql`);
  fs.writeFileSync(tmpFile, sql, "utf8");
  try {
    const localWrangler = path.resolve("apps", "web", "node_modules", "wrangler", "bin", "wrangler.js");
    const res = fs.existsSync(localWrangler)
      ? spawnSync(process.execPath, [localWrangler, "d1", "execute", "shuddho-bazar-db", "--remote", "--yes", "--file", tmpFile], {
          stdio: "inherit",
        })
      : spawnSync("npx", ["wrangler", "d1", "execute", "shuddho-bazar-db", "--remote", "--yes", "--file", tmpFile], {
          shell: true,
          stdio: "inherit",
        });
    if (res.status !== 0) process.exit(res.status || 1);
    console.log(`Updated remote Cloudflare D1 password for active admin user "${username}".`);
  } finally {
    try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
  }
} else {
  const existing = db.prepare("SELECT id FROM admin_users WHERE username = ?").get(username);
  if (existing) {
    db.prepare(
      "UPDATE admin_users SET password_hash = ?, password_salt = ?, active = 1, updated_at = datetime('now') WHERE id = ?",
    ).run(hash, salt, existing.id);
    console.log(`Updated local SQLite password for active admin user "${username}".`);
  } else {
    db.prepare(
      "INSERT INTO admin_users (username, full_name, role, password_hash, password_salt, active) VALUES (?, 'সুপার অ্যাডমিন', 'admin', ?, ?, 1)",
    ).run(username, hash, salt);
    console.log(`Created active admin user "${username}" in local SQLite.`);
  }
}
