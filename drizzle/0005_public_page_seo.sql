ALTER TABLE location_pages
  ADD COLUMN IF NOT EXISTS focus_keyword text,
  ADD COLUMN IF NOT EXISTS canonical_url text,
  ADD COLUMN IF NOT EXISTS robots_index boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS robots_follow boolean NOT NULL DEFAULT true;

ALTER TABLE export_pages
  ADD COLUMN IF NOT EXISTS source_social_meta jsonb,
  ADD COLUMN IF NOT EXISTS focus_keyword text,
  ADD COLUMN IF NOT EXISTS canonical_url text,
  ADD COLUMN IF NOT EXISTS robots_index boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS robots_follow boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS twitter_title text,
  ADD COLUMN IF NOT EXISTS twitter_description text,
  ADD COLUMN IF NOT EXISTS twitter_image_id uuid REFERENCES media(id);

CREATE TABLE IF NOT EXISTS listing_page_seo (
  path text PRIMARY KEY,
  seo_title text, seo_description text, focus_keyword text, canonical_url text,
  robots_index boolean, robots_follow boolean, og_title text, og_description text,
  og_image_id uuid REFERENCES media(id)
);
