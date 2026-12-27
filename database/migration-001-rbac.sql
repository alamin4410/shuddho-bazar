-- Idempotent RBAC migration for Shuddho Bazar (SQLite / Cloudflare D1)

CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'moderator', 'cashier')),
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username);

INSERT OR IGNORE INTO admin_users (username, full_name, role, password_hash, password_salt, active)
VALUES ('admin', 'সুপার অ্যাডমিন', 'admin', 'MK1vPcDDGilmLPBtGe-eicfmSTa7vhIkjfS3Qf8wSMI', 'aNt9Y922LWH3aRarGGyR4A', 1);
