-- Extraction des références : statut sur le document et table des références.
ALTER TABLE documents
  ADD COLUMN references_status VARCHAR(10) NOT NULL DEFAULT 'pending'
    CHECK (references_status IN ('pending', 'done', 'none', 'no_text', 'failed')),
  ADD COLUMN references_extracted_at TIMESTAMPTZ;

CREATE TABLE document_references (
  id           SERIAL PRIMARY KEY,
  document_id  INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  position     INT NOT NULL,
  raw_text     TEXT NOT NULL,
  authors      TEXT,
  year         INT,
  doi          TEXT,
  url          TEXT,
  confidence   VARCHAR(6) NOT NULL CHECK (confidence IN ('high', 'medium', 'low')),
  source       VARCHAR(10) NOT NULL DEFAULT 'auto' CHECK (source IN ('auto', 'manual')),
  page         INT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT document_references_position_unique UNIQUE (document_id, position)
);

CREATE INDEX document_references_document_idx ON document_references (document_id);
