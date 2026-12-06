// =============================================================
// Offline sync
// -------------------------------------------------------------
// How it works, in short:
//  1. Every add / edit / delete is first saved on this device in a
//     "waiting list" (the outbox) and shown on screen right away.
//  2. When we're online, the waiting list is sent to Supabase one
//     change at a time, in the same order the changes were made.
//  3. Each new item gets its own unique id on the device, and new
//     items are sent as "insert if it doesn't exist yet". So if the
//     internet drops halfway and we send the same change twice, it is
//     still only saved once. No duplicates, no conflicts.
// =============================================================

import { supabase } from './supabase';

export type TableName = 'courses' | 'routines' | 'assessments' | 'notes' | 'attendances';
export const ALL_TABLES: TableName[] = ['courses', 'routines', 'assessments', 'notes', 'attendances'];

// Ids are text (uuid) in most Supabase tables, but we also handle number ids
export type RowId = string | number;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = { id: RowId; [key: string]: any };
export type Snapshot = Record<TableName, Row[]>;

export interface PendingChange {
  changeId: string; // id of this change itself
  table: TableName;
  kind: 'insert' | 'update' | 'delete';
  rowId: RowId; // which row it's about
  data?: Record<string, unknown>; // the new values (insert / update)
  savedAt: string; // when the user made the change (ISO time)
}

const OUTBOX_KEY = 'trackrakho_outbox_v1';
const ID_MODE_KEY = 'trackrakho_id_mode_'; // + table name: 'client' (uuid ids) or 'server' (number ids)

export const emptySnapshot = (): Snapshot => ({
  courses: [],
  routines: [],
  assessments: [],
  notes: [],
  attendances: [],
});

// ---------- small helpers ----------

// Random unique id. crypto.randomUUID works on https and localhost.
export const makeId = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  // very old browsers: build a uuid by hand
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
};

export const loadOutbox = (): PendingChange[] => {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveOutbox = (outbox: PendingChange[]) => {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
  } catch {
    // storage full: the change still shows on screen for now
  }
};

const getIdMode = (table: TableName) => {
  try {
    return localStorage.getItem(ID_MODE_KEY + table) === 'server' ? 'server' : 'client';
  } catch {
    return 'client';
  }
};

const setIdMode = (table: TableName, mode: 'client' | 'server') => {
  try {
    localStorage.setItem(ID_MODE_KEY + table, mode);
  } catch {
    // ignore
  }
};

// Same sort order the database query uses, so new items land in the right spot
const sortRows = (table: TableName, rows: Row[]) => {
  const copy = [...rows];
  if (table === 'courses') copy.sort((a, b) => String(a.code).localeCompare(String(b.code)));
  if (table === 'routines') copy.sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  if (table === 'assessments')
    copy.sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime());
  if (table === 'notes')
    copy.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  if (table === 'attendances') copy.sort((a, b) => String(b.missed_date).localeCompare(String(a.missed_date)));
  return copy;
};

// ---------- applying changes on top of the data ----------

// Takes the data we got from Supabase and lays the waiting changes on top,
// so the screen shows exactly what the user did, even offline.
// markPending = true adds a little "_pending" flag + the time it was saved,
// which the screens use to show the "Saved offline" badge.
export const applyChanges = (base: Snapshot, changes: PendingChange[], markPending = true): Snapshot => {
  if (changes.length === 0) return base;

  const out: Snapshot = { ...base };
  const touched = new Set<TableName>();

  for (const change of changes) {
    const flag = markPending ? { _pending: true, _savedAt: change.savedAt } : {};
    let rows = out[change.table];

    if (change.kind === 'insert') {
      rows = [...rows.filter((r) => r.id !== change.rowId), { ...change.data, id: change.rowId, ...flag }];
    } else if (change.kind === 'update') {
      rows = rows.map((r) => (r.id === change.rowId ? { ...r, ...change.data, ...flag } : r));
    } else {
      rows = rows.filter((r) => r.id !== change.rowId);
      // deleting a course also removes its classes, assessments and attendance
      // (the database does the same thing)
      if (change.table === 'courses') {
        (['routines', 'assessments', 'attendances'] as TableName[]).forEach((t) => {
          out[t] = out[t].filter((r) => r.course_id !== change.rowId);
          touched.add(t);
        });
      }
    }

    out[change.table] = rows;
    touched.add(change.table);
  }

  // Classes, assessments and attendance show their course's name and colour,
  // so attach the latest course info (it might have been edited offline too)
  const courseById = new Map(out.courses.map((c) => [c.id, c]));
  (['routines', 'assessments', 'attendances'] as TableName[]).forEach((t) => {
    out[t] = out[t].map((r) => {
      const course = courseById.get(r.course_id);
      return course ? { ...r, courses: course } : r;
    });
  });

  touched.forEach((t) => {
    out[t] = sortRows(t, out[t]);
  });
  return out;
};

// After a new course gets a real id from the server (only happens with
// number ids), fix every waiting change that still uses the temporary id.
export const replaceTempId = (
  outbox: PendingChange[],
  table: TableName,
  tempId: RowId,
  realId: RowId
): PendingChange[] =>
  outbox.map((c) => {
    let next = c;
    if (c.table === table && c.rowId === tempId) next = { ...next, rowId: realId };
    if (table === 'courses' && c.data?.course_id === tempId) {
      next = { ...next, data: { ...next.data, course_id: realId } };
    }
    return next;
  });

// ---------- sending one change to Supabase ----------

export type SendResult =
  | { result: 'done'; newId?: RowId } // saved (newId only when the server picked the id)
  | { result: 'retry' } // no internet / server busy: keep it and try later
  | { result: 'failed'; message: string }; // the server said no (bad data): drop it

type DbError = { message: string; code?: string } | null;

const isTemporaryProblem = (status: number, error: DbError) =>
  (typeof navigator !== 'undefined' && !navigator.onLine) ||
  status === 0 ||
  status === 408 ||
  status === 429 ||
  status >= 500 ||
  /failed to fetch|networkerror|network request failed|load failed/i.test(error?.message || '');

const toResult = (status: number, error: DbError): SendResult => {
  if (!error) return { result: 'done' };
  if (isTemporaryProblem(status, error)) return { result: 'retry' };
  return { result: 'failed', message: error.message };
};

// "The id column only accepts numbers" errors from Postgres
const isNumberIdError = (error: DbError) =>
  !!error &&
  (error.code === '428C9' ||
    (error.code === '22P02' && /type (bigint|integer|smallint)/i.test(error.message)));

export const sendChange = async (change: PendingChange): Promise<SendResult> => {
  try {
    const table = supabase.from(change.table);

    if (change.kind === 'update') {
      const { error, status } = await table.update(change.data || {}).eq('id', change.rowId);
      return toResult(status, error);
    }

    if (change.kind === 'delete') {
      const { error, status } = await table.delete().eq('id', change.rowId);
      return toResult(status, error);
    }

    // --- insert ---
    if (getIdMode(change.table) === 'client') {
      // "insert, or do nothing if this id is already there" = safe to repeat
      const { error, status } = await table.upsert(
        { ...change.data, id: change.rowId },
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if (!isNumberIdError(error)) return toResult(status, error);
      // This table uses number ids. Remember that and let the server pick ids.
      setIdMode(change.table, 'server');
    }

    const { data, error, status } = await supabase
      .from(change.table)
      .insert(change.data || {})
      .select('id')
      .single();
    if (error) return toResult(status, error);
    return { result: 'done', newId: (data as { id: RowId }).id };
  } catch {
    // fetch itself blew up = no connection
    return { result: 'retry' };
  }
};
