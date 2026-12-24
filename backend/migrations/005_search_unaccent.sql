-- Recherche sans accents : « energie » trouve « énergie ».
CREATE EXTENSION IF NOT EXISTS unaccent;

-- unaccent est STABLE, pas IMMUTABLE : une colonne générée exige un wrapper IMMUTABLE.
CREATE OR REPLACE FUNCTION immutable_unaccent(input text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, input) $$;

DROP INDEX IF EXISTS documents_search_idx;
ALTER TABLE documents DROP COLUMN search_vector;
ALTER TABLE documents ADD COLUMN search_vector TSVECTOR GENERATED ALWAYS AS (
  setweight(to_tsvector('french', immutable_unaccent(coalesce(title, ''))), 'A') ||
  setweight(to_tsvector('french', immutable_unaccent(coalesce(description, ''))), 'B')
) STORED;
CREATE INDEX documents_search_idx ON documents USING GIN (search_vector);
