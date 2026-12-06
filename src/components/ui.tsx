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
