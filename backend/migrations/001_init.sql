-- Comptes : admins et super admin.
CREATE TABLE users (
  id                   SERIAL PRIMARY KEY,
  full_name            VARCHAR(120) NOT NULL,
  email                VARCHAR(160) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash        TEXT NOT NULL,
  role                 VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin')),
  is_active            BOOLEAN NOT NULL DEFAULT true,
  must_change_password BOOLEAN NOT NULL DEFAULT true,
  created_by           INT REFERENCES users(id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at        TIMESTAMPTZ
);

-- Un seul super admin possible.
CREATE UNIQUE INDEX users_single_super_admin ON users (role) WHERE role = 'super_admin';
