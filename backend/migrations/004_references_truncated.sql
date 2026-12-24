-- Plafond de 200 références atteint : signalé au lieu d'être tronqué en silence.
ALTER TABLE documents ADD COLUMN references_truncated BOOLEAN NOT NULL DEFAULT false;
