// =============================================================
// Email alerts (called every hour by Supabase pg_cron)
// -------------------------------------------------------------
// Sends:
//  1. A 7 AM email (your time zone) with today's classes, plus any
//     assignments with alerts ON that are due today or tomorrow.
//  2. A "3 hours left" email for assignments with alerts ON.
// Every email we send is written to the `alert_log` table first-time
// only, so the same email is never sent twice (even if the job runs
// twice, late, or gets retried).
//
// Settings (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY   your Resend API key
//   ALERT_EMAIL_TO   where the emails go (your email)
//   CRON_SECRET      any long random text; Supabase sends it to prove it's them
//   ALERT_EMAIL_FROM optional, default "Track Rakho <onboarding@resend.dev>"
//   ALERT_TIMEZONE   optional, default "Asia/Dhaka"
//   ALERT_SEMESTER   optional, e.g. "Fall 2026" = only that semester's classes
//
// Test it: open /api/alerts?test=1 with the secret (see README steps).
// =============================================================

import { PostgrestClient } from '@supabase/postgrest-js';

const TIME_ZONE = process.env.ALERT_TIMEZONE || 'Asia/Dhaka';
const MORNING_HOUR = 7; // 7 AM
const MORNING_LAST_HOUR = 11; // if the 7 AM run was missed, still send until 11 AM
const HOURS_BEFORE = 3;

type Course = { code: string; section?: string; name: string; faculty?: string; semester?: string };
type Assignment = { id: string | number; title: string; topics?: string | null; due_date: string; courses?: Course };
type ClassSlot = { start_time: string; end_time: string; room: string; courses?: Course };

const db = () =>
  new PostgrestClient(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1`, {
    headers: {
      apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
    },
  });

// ---------- time helpers (everything in your time zone) ----------

// "YYYY-MM-DD", hour (0-23) and weekday name for a moment, in TIME_ZONE
const localInfo = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
    weekday: 'long',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')) % 24,
    weekday: get('weekday'),
  };
};

// "2026-12-13" + 1 day = "2026-12-14"
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const formatDue = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

// "14:30" -> "2:30 PM"
const formatClock = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

// ---------- email ----------

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const courseLabel = (c?: Course) => (c ? `${c.code}${c.name ? ` · ${c.name}` : ''}` : '');

// Simple, email-safe HTML (inline styles, no external CSS)
const emailLayout = (heading: string, sections: string) => `
<div style="background:#f5f3ee;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1d1b18">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e7e2d8;border-radius:16px;overflow:hidden">
    <div style="background:#1c1d4f;color:#ffffff;padding:18px 22px">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;opacity:.75">Track Rakho</div>
      <div style="font-size:20px;font-weight:700;margin-top:4px">${escapeHtml(heading)}</div>
    </div>
    <div style="padding:8px 22px 20px">${sections}</div>
  </div>
</div>`;

const section = (title: string, rows: string[]) =>
  rows.length === 0
    ? ''
    : `<h3 style="font-size:13px;letter-spacing:1px;text-transform:uppercase;color:#858075;margin:18px 0 8px">${escapeHtml(title)}</h3>${rows.join('')}`;

const row = (main: string, sub: string, extra?: string | null) => `
<div style="border:1px solid #e7e2d8;border-radius:12px;padding:12px 14px;margin-bottom:8px">
  <div style="font-weight:700;font-size:15px">${escapeHtml(main)}</div>
  <div style="color:#4a463f;font-size:13px;margin-top:2px">${escapeHtml(sub)}</div>
  ${extra ? `<div style="color:#858075;font-size:13px;margin-top:4px">Topics: ${escapeHtml(extra)}</div>` : ''}
</div>`;

const assignmentRow = (a: Assignment) => row(a.title, `${courseLabel(a.courses)} — due ${formatDue(a.due_date)}`, a.topics);

async function sendEmail(subject: string, html: string) {
  const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.ALERT_EMAIL_FROM || 'Track Rakho <onboarding@resend.dev>',
      to: process.env.ALERT_EMAIL_TO!.split(',').map((e) => e.trim()),
      subject,
      html,
    }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
}

// ---------- the hourly job ----------

export async function GET(request: Request) {
  // Only Supabase (who knows the secret) may run this
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Not allowed' }, { status: 401 });
  }
  if (!process.env.RESEND_API_KEY || !process.env.ALERT_EMAIL_TO) {
    return Response.json({ error: 'RESEND_API_KEY or ALERT_EMAIL_TO is not set' }, { status: 500 });
  }

  // ?now=2026-12-14T07:00:00+06:00 pretends it's that time (for testing; secret still needed)
  const fakeNow = new URL(request.url).searchParams.get('now');
  const now = fakeNow ? new Date(fakeNow) : new Date();
  const today = localInfo(now);
  const tomorrow = addDays(today.day, 1);
  const sent: string[] = [];

  try {
    // ?test=1 sends a test email right away, to check the setup
    if (new URL(request.url).searchParams.get('test') === '1') {
      await sendEmail(
        'Track Rakho test email ✅',
        emailLayout('Email alerts are working', row('All set!', 'You will get your reminders here.'))
      );
      return Response.json({ ok: true, sent: ['test'] });
    }

    const supabase = db();

    // Assignments with alerts ON that aren't done and aren't past due
    const { data: assignmentData, error: aErr } = await supabase
      .from('assessments')
      .select('*, courses(*)')
      .eq('type', 'Assignment')
      .eq('email_alert', true)
      .or('is_done.is.null,is_done.eq.false')
      .gt('due_date', now.toISOString())
      .order('due_date', { ascending: true });
    if (aErr) throw new Error(`Reading assignments failed: ${aErr.message}`);
    const assignments = (assignmentData || []) as Assignment[];

    // Which emails were already sent (so we never send one twice)
    const alreadySent = async (keys: string[]) => {
      if (keys.length === 0) return new Set<string>();
      const { data, error } = await supabase.from('alert_log').select('key').in('key', keys);
      if (error) throw new Error(`Reading alert_log failed: ${error.message}`);
      return new Set((data || []).map((r: { key: string }) => r.key));
    };
    const markSent = async (keys: string[]) => {
      const { error } = await supabase
        .from('alert_log')
        .upsert(keys.map((key) => ({ key })), { onConflict: 'key', ignoreDuplicates: true });
      if (error) console.error('Writing alert_log failed:', error.message);
    };

    // ----- 1. Morning email (7 AM) -----
    const morningKey = `morning:${today.day}`;
    if (today.hour >= MORNING_HOUR && today.hour <= MORNING_LAST_HOUR) {
      const done = await alreadySent([morningKey]);
      if (!done.has(morningKey)) {
        const { data: classData, error: cErr } = await supabase
          .from('routines')
          .select('*, courses(*)')
          .eq('day_of_week', today.weekday)
          .order('start_time', { ascending: true });
        if (cErr) throw new Error(`Reading classes failed: ${cErr.message}`);

        const semester = process.env.ALERT_SEMESTER;
        const classes = ((classData || []) as ClassSlot[]).filter(
          (c) => !semester || c.courses?.semester === semester
        );
        const dueToday = assignments.filter((a) => localInfo(new Date(a.due_date)).day === today.day);
        const dueTomorrow = assignments.filter((a) => localInfo(new Date(a.due_date)).day === tomorrow);

        if (classes.length + dueToday.length + dueTomorrow.length > 0) {
          const classRows = classes.map((c) =>
            row(
              `${formatClock(c.start_time)} – ${formatClock(c.end_time)}`,
              `${courseLabel(c.courses)} · Room ${c.room}${c.courses?.faculty ? ` · ${c.courses.faculty}` : ''}`
            )
          );
          const parts: string[] = [];
          if (classes.length) parts.push(`${classes.length} ${classes.length === 1 ? 'class' : 'classes'}`);
          if (dueToday.length) parts.push(`${dueToday.length} due today`);
          if (dueTomorrow.length) parts.push(`${dueTomorrow.length} due tomorrow`);

          await sendEmail(
            `Today: ${parts.join(', ')}`,
            emailLayout(
              `Good morning! Here's your ${today.weekday}`,
              section('Due today', dueToday.map(assignmentRow)) +
                section('Due tomorrow', dueTomorrow.map(assignmentRow)) +
                section("Today's classes", classRows)
            )
          );
          sent.push(morningKey);
        }
        // remember we handled this morning (even if there was nothing to send)
        await markSent([morningKey]);
      }
    }

    // ----- 2. "3 hours left" email -----
    const soon = assignments.filter(
      (a) => new Date(a.due_date).getTime() - now.getTime() <= HOURS_BEFORE * 60 * 60 * 1000
    );
    // the due date is part of the key, so moving the deadline re-arms the alert
    const soonKeys = soon.map((a) => `3h:${a.id}:${a.due_date}`);
    const done = await alreadySent(soonKeys);
    const toSend = soon.filter((_, i) => !done.has(soonKeys[i]));

    if (toSend.length > 0) {
      await sendEmail(
        toSend.length === 1
          ? `⏰ 3 hours left: ${toSend[0].title} (${toSend[0].courses?.code ?? ''})`
          : `⏰ ${toSend.length} assignments due in 3 hours`,
        emailLayout('Due in less than 3 hours', section('Finish these', toSend.map(assignmentRow)))
      );
      const keys = toSend.map((a) => `3h:${a.id}:${a.due_date}`);
      await markSent(keys);
      sent.push(...keys);
    }

    return Response.json({ ok: true, localTime: `${today.day} ${today.hour}:00 ${TIME_ZONE}`, sent });
  } catch (err) {
    console.error('Alert job failed:', err);
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
