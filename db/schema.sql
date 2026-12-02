-- UGC Ad Studio schema (Phase 1). Idempotent: safe to run repeatedly.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS products (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  description   text NOT NULL DEFAULT '',
  url           text,
  category      text,
  images        jsonb NOT NULL DEFAULT '[]',      -- storage-relative paths of uploads
  cutout_path   text,                             -- RGBA cutout of the primary image
  palette       jsonb,                            -- extracted brand colors
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ads (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  language      text NOT NULL DEFAULT 'en' CHECK (language IN ('en','ur','hi')),
  duration_s    int  NOT NULL DEFAULT 10 CHECK (duration_s IN (5,8,10)),
  aspect        text NOT NULL DEFAULT '9:16' CHECK (aspect IN ('9:16','16:9','1:1')),
  preference    text NOT NULL DEFAULT 'balanced' CHECK (preference IN ('fast','balanced','best')),
  direction     text,                             -- requested creative angle, null = auto
  cta           text,                             -- optional user CTA text
  voice         text,                             -- optional voice override
  plan          jsonb,                            -- chosen direction + scene plan + script
  directions    jsonb,                            -- all generated creative directions
  status        text NOT NULL DEFAULT 'queued',
  output_path   text,
  output_meta   jsonb,                            -- ffprobe facts + source/export resolution
  qa_report     jsonb,
  error         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scenes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_id         uuid NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
  idx           int  NOT NULL,
  purpose       text NOT NULL,
  start_s       real NOT NULL,
  end_s         real NOT NULL,
  script_line   text NOT NULL DEFAULT '',
  on_screen     text NOT NULL DEFAULT '',
  visual        jsonb NOT NULL DEFAULT '{}',      -- template, background source, model used
  source_res    text,                             -- true resolution of the visual source
  UNIQUE (ad_id, idx)
);

-- Job queue. Workers claim with FOR UPDATE SKIP LOCKED.
CREATE TABLE IF NOT EXISTS jobs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_id         uuid NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
  kind          text NOT NULL DEFAULT 'generate_ad',
  status        text NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued','analyzing_product','writing_script','generating_voice',
                                  'generating_visuals','processing_video','rendering','completed','failed')),
  detail        text,
  attempts      int  NOT NULL DEFAULT 0,
  locked_by     text,
  locked_at     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);
CREATE INDEX IF NOT EXISTS jobs_queue_idx ON jobs (created_at) WHERE status = 'queued';

-- Append-only event log: what the UI shows. Real events only.
CREATE TABLE IF NOT EXISTS job_events (
  id            bigserial PRIMARY KEY,
  job_id        uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  status        text NOT NULL,
  message       text NOT NULL,
  data          jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS job_events_job_idx ON job_events (job_id, id);

-- Content-addressed step cache: retries reuse finished work.
CREATE TABLE IF NOT EXISTS assets (
  hash          text PRIMARY KEY,
  kind          text NOT NULL,
  path          text,
  meta          jsonb NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS provider_usage (
  id            bigserial PRIMARY KEY,
  job_id        uuid REFERENCES jobs(id) ON DELETE SET NULL,
  engine        text NOT NULL,
  provider      text NOT NULL,
  model         text NOT NULL,
  status        text NOT NULL,                    -- ok | error | skipped
  error_code    text,
  latency_ms    int,
  meta          jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
