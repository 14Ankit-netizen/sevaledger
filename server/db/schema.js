const SQLITE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    avatar_uri TEXT NOT NULL DEFAULT '',
    email_verified INTEGER NOT NULL DEFAULT 0,
    mfa_totp_enabled INTEGER NOT NULL DEFAULT 0,
    mfa_totp_secret TEXT,
    mfa_sms_enabled INTEGER NOT NULL DEFAULT 0,
    mfa_phone TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS otp_codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL COLLATE NOCASE,
    purpose TEXT NOT NULL CHECK (purpose IN ('register', 'mfa_sms')),
    code_hash TEXT NOT NULL,
    pending_password_hash TEXT,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_codes(email, purpose)`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS mfa_challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL DEFAULT 'login' CHECK (action IN ('login', 'manage')),
    token_hash TEXT NOT NULL UNIQUE,
    pending_totp_secret TEXT,
    pending_phone TEXT,
    handoff_code TEXT,
    code_challenge TEXT,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS mfa_trusted_devices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    device_token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    event_name TEXT NOT NULL,
    event_date TEXT NOT NULL,
    venue TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (status IN ('Upcoming', 'Completed')),
    created_by_id TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date)`,
  `CREATE TABLE IF NOT EXISTS contributions (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    contributor_name TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    remarks TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'Bank Transfer', 'UPI', 'Other')),
    contribution_date TEXT NOT NULL,
    created_by_id TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_contributions_event ON contributions(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_contributions_date ON contributions(contribution_date)`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    particular TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    paid_by TEXT NOT NULL,
    expense_date TEXT NOT NULL,
    created_by_id TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_event ON expenses(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date)`,
  `CREATE TABLE IF NOT EXISTS deletion_requests (
    id TEXT PRIMARY KEY,
    member_name TEXT NOT NULL DEFAULT '',
    member_email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Completed', 'Withdrawn')),
    created_by_id TEXT NOT NULL,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_deletion_requests_status ON deletion_requests(status)`,
  `CREATE INDEX IF NOT EXISTS idx_deletion_requests_creator ON deletion_requests(created_by_id)`,
  `CREATE TABLE IF NOT EXISTS uploaded_files (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    storage_filename TEXT NOT NULL,
    file_data TEXT,
    created_date TEXT NOT NULL
  )`,
];

const POSTGRES_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    avatar_uri TEXT NOT NULL DEFAULT '',
    email_verified INTEGER NOT NULL DEFAULT 0,
    mfa_totp_enabled INTEGER NOT NULL DEFAULT 0,
    mfa_totp_secret TEXT,
    mfa_sms_enabled INTEGER NOT NULL DEFAULT 0,
    mfa_phone TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email))`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS otp_codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('register', 'mfa_sms')),
    code_hash TEXT NOT NULL,
    pending_password_hash TEXT,
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_codes(email, purpose)`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS mfa_challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL DEFAULT 'login' CHECK (action IN ('login', 'manage')),
    token_hash TEXT NOT NULL UNIQUE,
    pending_totp_secret TEXT,
    pending_phone TEXT,
    handoff_code TEXT,
    code_challenge TEXT,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS mfa_trusted_devices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    device_token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_date TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    event_name TEXT NOT NULL,
    event_date TEXT NOT NULL,
    venue TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (status IN ('Upcoming', 'Completed')),
    created_by_id TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date)`,
  `CREATE TABLE IF NOT EXISTS contributions (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    contributor_name TEXT NOT NULL,
    amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    remarks TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL DEFAULT 'Cash' CHECK (payment_method IN ('Cash', 'Bank Transfer', 'UPI', 'Other')),
    contribution_date TEXT NOT NULL,
    created_by_id TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_contributions_event ON contributions(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_contributions_date ON contributions(contribution_date)`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    particular TEXT NOT NULL,
    amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    paid_by TEXT NOT NULL,
    expense_date TEXT NOT NULL,
    created_by_id TEXT,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_event ON expenses(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date)`,
  `CREATE TABLE IF NOT EXISTS deletion_requests (
    id TEXT PRIMARY KEY,
    member_name TEXT NOT NULL DEFAULT '',
    member_email TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Completed', 'Withdrawn')),
    created_by_id TEXT NOT NULL,
    created_date TEXT NOT NULL,
    updated_date TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_deletion_requests_status ON deletion_requests(status)`,
  `CREATE INDEX IF NOT EXISTS idx_deletion_requests_creator ON deletion_requests(created_by_id)`,
  `CREATE TABLE IF NOT EXISTS uploaded_files (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    storage_filename TEXT NOT NULL,
    file_data TEXT,
    created_date TEXT NOT NULL
  )`,
  `ALTER TABLE uploaded_files ADD COLUMN IF NOT EXISTS file_data TEXT`,
];

export async function runMigrations(db) {
  const statements = db.driver === "postgres" ? POSTGRES_STATEMENTS : SQLITE_STATEMENTS;
  if (typeof db.execBatch === "function") {
    await db.execBatch(statements);
  } else {
    for (const sql of statements) {
      await db.exec(sql);
    }
  }

  if (db.driver !== "postgres") {
    const cols = await db.all("PRAGMA table_info(uploaded_files)");
    const hasFileData = cols.some((col) => col.name === "file_data");
    if (!hasFileData) {
      await db.exec("ALTER TABLE uploaded_files ADD COLUMN file_data TEXT");
    }
  }
}
