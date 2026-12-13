'use client';

// Small building blocks shared by all the screens, so every page
// uses the same header, empty state, chips and confirm popup.

import React from 'react';
import {
  Check,
  CheckCircle2,
  FileCheck2,
  ClipboardList,
  BookOpenCheck,
  GraduationCap,
  X,
  CloudOff,
  RefreshCw,
  CloudUpload,
  CalendarClock,
  MapPin,
  BookText,
  Pencil,
  Trash2,
  BellRing,
} from 'lucide-react';
import { Assessment, AssessmentType } from '@/lib/types';
import { getCountdownBadge, TYPE_TONES } from '@/lib/helpers';

export const TYPE_ICONS: Record<AssessmentType, React.ComponentType<{ className?: string }>> = {
  Quiz: FileCheck2,
  Assignment: ClipboardList,
  Midterm: BookOpenCheck,
  Final: GraduationCap,
};

// ---------- Page header ----------
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-sm text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </div>
  );
}

// ---------- Empty state ----------
export function EmptyState({
  icon: Icon,
  title,
  text,
  compact = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/60 text-center ${
        compact ? 'px-6 py-8' : 'px-6 py-14'
      }`}
    >
      <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-surface-3 text-muted">
        <Icon className="size-5" />
      </div>
      <p className="text-sm font-bold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">{text}</p>}
    </div>
  );
}

// ---------- Assessment type chip ----------
export function TypeChip({ type, onClick }: { type: AssessmentType; onClick?: () => void }) {
  const Icon = TYPE_ICONS[type];
  const cls = `chip ${TYPE_TONES[type].chip}`;
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cls} cursor-pointer hover:opacity-80`}>
        <Icon className="size-3" />
        {type}
      </button>
    );
  }
  return (
    <span className={cls}>
      <Icon className="size-3" />
      {type}
    </span>
  );
}

// ---------- Countdown / Done pill ----------
export function StatusPill({ isoDate, done }: { isoDate: string; done: boolean }) {
  if (done) {
    return (
      <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/12 dark:text-emerald-300 dark:ring-emerald-500/25">
        <CheckCircle2 className="size-3" />
        Done
      </span>
    );
  }
  const countdown = getCountdownBadge(isoDate);
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11px] font-bold ${countdown.style}`}
    >
      {countdown.label}
    </span>
  );
}

// ---------- Calendar-style date tile ----------
export function DateTile({ isoDate, done = false }: { isoDate: string; done?: boolean }) {
  const d = new Date(isoDate);
  return (
    <div
      className={`flex w-12 shrink-0 flex-col self-start items-center justify-center overflow-hidden rounded-xl border text-center ${
        done ? 'border-emerald-200 dark:border-emerald-500/25' : 'border-line'
      }`}
    >
      <span
        className={`w-full py-0.5 text-[9px] font-extrabold tracking-[0.12em] uppercase ${
          done
            ? 'bg-emerald-500 text-white'
            : 'bg-accent-600 text-white dark:bg-accent-500'
        }`}
      >
        {d.toLocaleDateString('en-US', { month: 'short' })}
      </span>
      <span className="stat-number bg-surface py-1 text-lg leading-none text-ink w-full">
        {d.getDate()}
      </span>
    </div>
  );
}

// ---------- Mark-done toggle ----------
export function DoneToggle({ done, onClick }: { done: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={done ? 'Marked as done' : 'Mark as done'}
      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-all duration-150 active:scale-95 ${
        done
          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/12 dark:text-emerald-300 dark:hover:bg-emerald-500/20'
          : 'text-ink-2 ring-1 ring-line hover:bg-emerald-50 hover:text-emerald-700 hover:ring-emerald-200 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300 dark:hover:ring-emerald-500/25'
      }`}
    >
      <span
        className={`grid size-4 place-items-center rounded-[5px] border transition-colors ${
          done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-line-strong'
        }`}
      >
        {done && <Check className="size-3 stroke-[3]" />}
      </span>
      <span>{done ? 'Done' : 'Mark Done'}</span>
    </button>
  );
}

// ---------- "Are you sure?" popup for marking done ----------
export function ConfirmDoneDialog({
  item,
  onCancel,
  onConfirm,
}: {
  item: Assessment;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const label = (
    <span className="font-bold text-ink">
      {item.courses?.code || item.type}
      {item.title ? ` (${item.title})` : ''}
    </span>
  );

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up relative w-full max-w-sm rounded-3xl border border-line bg-surface p-6 shadow-pop"
      >
        <button type="button" onClick={onCancel} aria-label="Close" className="icon-btn absolute top-3 right-3">
          <X className="size-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-400">
            <CheckCircle2 className="size-6" />
          </div>
          <h3 className="section-title">Are you sure?</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Do you want to {item.is_done ? 'unmark' : 'mark'} {label} as done?
          </p>

          <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
            <button type="button" onClick={onCancel} className="btn btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="btn bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {item.is_done ? 'Yes, Unmark' : 'Yes, Mark Done'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- "Saved offline" badge for items not synced yet ----------
export function PendingBadge({ item }: { item: { _pending?: boolean; _savedAt?: string } }) {
  if (!item._pending) return null;

  const saved = item._savedAt ? new Date(item._savedAt) : null;
  let timeLabel = '';
  if (saved) {
    const isToday = saved.toDateString() === new Date().toDateString();
    timeLabel = saved.toLocaleString('en-US', {
      ...(isToday ? {} : { month: 'short', day: 'numeric' }),
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  return (
    <span
      title="Saved on this device. It will be sent to the database when you're online."
      className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-500/25"
    >
      <CloudOff className="size-3" />
      Saved offline{timeLabel ? ` · ${timeLabel}` : ''}
    </span>
  );
}

// ---------- Bar at the top that shows offline / syncing state ----------
export function SyncStatusBar({
  online,
  waiting,
  syncing,
  justSynced,
  onSyncNow,
}: {
  online: boolean;
  waiting: number;
  syncing: boolean;
  justSynced: boolean;
  onSyncNow: () => void;
}) {
  const changesText = `${waiting} ${waiting === 1 ? 'change' : 'changes'}`;

  if (!online) {
    return (
      <div className="animate-fade-in mb-6 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 backdrop-blur-sm dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
        <CloudOff className="size-5 shrink-0" />
        <p>
          <span className="font-bold">You&apos;re offline.</span>{' '}
          {waiting > 0
            ? `${changesText} saved on this device. They'll sync automatically when you're back online.`
            : 'You can still view and add everything. Changes will sync when you reconnect.'}
        </p>
      </div>
    );
  }

  if (waiting > 0 || syncing) {
    return (
      <div className="animate-fade-in mb-6 flex items-center justify-between gap-3 rounded-2xl border border-accent-200 bg-accent-50/90 px-4 py-3 text-sm text-accent-900 backdrop-blur-sm dark:border-accent-500/25 dark:bg-accent-500/10 dark:text-accent-200">
        <span className="flex items-center gap-3">
          <RefreshCw className={`size-5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
          <span>
            <span className="font-bold">{syncing ? 'Syncing…' : 'Waiting to sync.'}</span> {changesText} not
            saved to the database yet.
          </span>
        </span>
        {!syncing && (
          <button type="button" onClick={onSyncNow} className="btn btn-sm btn-secondary shrink-0">
            Sync now
          </button>
        )}
      </div>
    );
  }

  if (justSynced) {
    return (
      <div className="animate-fade-in mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CloudUpload className="size-5 shrink-0" />
        All changes synced.
      </div>
    );
  }

  return null;
}

// ---------- Assessment card (quiz / assignment / midterm / final) ----------
// Built to be read top to bottom:
//   1. what it is (big title) + which course
//   2. when it's due, where, and what to study, each on its own labelled line
//   3. actions at the bottom
export function AssessmentCard({
  item,
  showType = false,
  onToggleDone,
  onEdit,
  onDelete,
  onTypeClick,
}: {
  item: Assessment & { _pending?: boolean; _savedAt?: string };
  showType?: boolean; // show the Quiz/Assignment/... tag (useful on the Today screen)
  onToggleDone?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onTypeClick?: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const isExam = item.type === 'Midterm' || item.type === 'Final';
  const isDone = Boolean(item.is_done);
  const due = new Date(item.due_date);
  const courseColor = item.courses?.color || 'var(--accent-500)';

  // Exams don't have their own title, so use e.g. "Theory Midterm Exam"
  const title = item.title || `${item.category ? `${item.category} ` : ''}${item.type}`;

  const dueText = due.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div
      className={`card relative overflow-hidden transition-opacity ${isDone ? 'opacity-70' : ''}`}
    >
      {/* course colour strip on the left edge */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1.5"
        style={{ backgroundColor: isDone ? '#10b981' : courseColor }}
      />

      <div className="py-4 pr-4 pl-6">
        {/* top: course + status */}
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-xs font-bold tracking-wide text-muted uppercase">
            {item.courses?.code}
            {item.courses?.section ? ` · Sec ${item.courses.section}` : ''}
          </p>
          <StatusPill isoDate={item.due_date} done={isDone} />
        </div>

        {/* title */}
        <h3
          className={`mt-1.5 text-lg leading-snug font-extrabold tracking-tight ${
            isDone ? 'text-muted line-through decoration-2' : 'text-ink'
          }`}
        >
          {title}
        </h3>
        {item.courses?.name && <p className="mt-0.5 text-sm text-muted">{item.courses.name}</p>}

        {/* tags (only where they add info) */}
        {(showType || item._pending || (item.email_alert && !isDone)) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <PendingBadge item={item} />
            {item.email_alert && !isDone && (
              <span className="chip chip-accent" title="Reminder emails are on">
                <BellRing className="size-3" />
                Email reminders
              </span>
            )}
            {showType && <TypeChip type={item.type} onClick={onTypeClick} />}
            {showType && (item.type === 'Assignment' || isExam) && item.category && (
              <span className="chip chip-neutral">{item.category}</span>
            )}
          </div>
        )}

        {/* details */}
        <dl className="mt-3.5 space-y-2 text-sm">
          <DetailRow icon={CalendarClock} label="Due">
            <span className={isDone ? '' : 'font-semibold text-ink'}>{dueText}</span>
          </DetailRow>
          {item.room && (
            <DetailRow icon={MapPin} label="Room">
              {item.room}
            </DetailRow>
          )}
          {item.topics && (
            <DetailRow icon={BookText} label="Topics">
              {item.topics}
            </DetailRow>
          )}
        </dl>
      </div>

      {/* actions */}
      {(onToggleDone || onEdit || onDelete) && (
        <div className="flex items-center justify-between gap-2 border-t border-line py-2.5 pr-3 pl-6">
          {confirmDelete ? (
            <div className="animate-fade-in flex w-full items-center justify-between gap-2">
              <span className="text-sm font-bold text-rose-600 dark:text-rose-400">Delete this?</span>
              <div className="flex gap-1.5">
                <button onClick={() => setConfirmDelete(false)} className="btn btn-sm btn-secondary">
                  Cancel
                </button>
                <button
                  onClick={() => {
                    onDelete?.();
                    setConfirmDelete(false);
                  }}
                  className="btn btn-sm btn-danger"
                >
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <>
              {onToggleDone ? <DoneToggle done={isDone} onClick={onToggleDone} /> : <span />}
              <div className="flex items-center gap-0.5">
                {onEdit && (
                  <button onClick={onEdit} title="Edit" aria-label="Edit" className="icon-btn icon-btn-accent">
                    <Pencil className="size-4" />
                  </button>
                )}
                {onDelete && (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    title="Delete"
                    aria-label="Delete"
                    className="icon-btn icon-btn-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// One labelled line inside the card, e.g.  [icon] Due   Sun, Dec 27, 11:59 PM
function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" />
      <dt className="w-14 shrink-0 font-semibold text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-ink-2">{children}</dd>
    </div>
  );
}
