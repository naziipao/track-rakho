-- =============================================================
-- Track Rakho: email alerts setup
-- Paste into Supabase → SQL Editor → New query → Run.
-- Do STEP 1 before merging the app update (the app saves the new
-- email_alert field, so the column must exist first).
-- =============================================================

-- STEP 1: database changes ----------------------------------------
-- remembers which assignments have reminders turned on
alter table assessments
  add column if not exists email_alert boolean not null default false;

-- remembers which emails were already sent, so none is sent twice
create table if not exists alert_log (
  key text primary key,
  sent_at timestamptz not null default now()
);


-- STEP 2: run the alert check every hour (do this AFTER the app is
-- deployed and the Vercel settings are added) ----------------------
-- Replace the two placeholders:
--   YOUR-SITE.vercel.app  → your app's address
--   YOUR_CRON_SECRET      → the same CRON_SECRET you put in Vercel
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'track-rakho-alerts',
  '0 * * * *',  -- at minute 0 of every hour
  $$
  select net.http_get(
    url := 'https://YOUR-SITE.vercel.app/api/alerts',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR_CRON_SECRET')
  );
  $$
);

-- To stop the alerts later:
--   select cron.unschedule('track-rakho-alerts');
