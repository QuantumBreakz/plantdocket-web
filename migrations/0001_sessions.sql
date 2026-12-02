-- Ephemeral employee browser sessions owned by the web server (00-service-contracts: Employee web).
CREATE TABLE sessions (
  id_sha256     bytea PRIMARY KEY,
  principal_id  uuid NOT NULL,
  csrf_token    text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL
);
CREATE INDEX sessions_principal ON sessions (principal_id);
CREATE INDEX sessions_expires ON sessions (expires_at);
