-- Documents publiés.
CREATE TABLE documents (
  id                  SERIAL PRIMARY KEY,
  title               VARCHAR(200) NOT NULL,
  description         TEXT CHECK (char_length(description) <= 2000),
  doc_date            DATE NOT NULL,
  year                INT GENERATED ALWAYS AS (EXTRACT(YEAR FROM doc_date)::int) STORED,
  pdf_path            TEXT NOT NULL,
  pdf_original_name   TEXT NOT NULL,
  pdf_size            BIGINT NOT NULL,
  ppt_path            TEXT,
  ppt_original_name   TEXT,
  ppt_size            BIGINT,
  image_path          TEXT,
  image_original_name TEXT,
  image_size          BIGINT,
  uploaded_by         INT REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_vector       TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('french', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('french', coalesce(description, '')), 'B')
  ) STORED
);

CREATE INDEX documents_year_idx ON documents (year);
CREATE INDEX documents_doc_date_idx ON documents (doc_date DESC);
CREATE INDEX documents_uploaded_by_idx ON documents (uploaded_by);
CREATE INDEX documents_search_idx ON documents USING GIN (search_vector);
