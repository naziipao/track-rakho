'use client';

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  CalendarX2,
  ShieldCheck,
  AlertTriangle,
  Check,
  X,
  BookOpen,
  UserCheck,
  PartyPopper,
} from 'lucide-react';
import { Attendance, Course } from '@/lib/types';
import { PendingBadge, EmptyState, PageHeader } from '@/components/ui';

interface AttendanceViewProps {
  courses: Course[];
  attendances: Attendance[];
  activeSemester: string;
  saving: boolean;
  onAddAttendance: (payload: {
    course_id: string;
    missed_date: string;
    note: string;
  }) => Promise<boolean>;
  onUpdateAttendance: (
    id: string,
    payload: { course_id: string; missed_date: string; note: string }
  ) => Promise<boolean>;
  onDeleteAttendance: (id: string) => Promise<void>;
  onUpdateCourseTotalClasses: (courseId: string, totalClasses: number) => Promise<void>;
}

const getTodayISO = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatDisplayDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

// Colour of the attendance % depending on which line it's above
const pctTone = (pct: number) => {
  if (pct >= 90) return { bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', label: 'Safe' };
  if (pct >= 70) return { bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', label: 'Careful' };
  return { bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400', label: 'At risk' };
};

// Horizontal bar with the 70% and 90% lines marked on it
function AttendanceBar({ pct, showLabels = false }: { pct: number; showLabels?: boolean }) {
  const tone = pctTone(pct);
  return (
    <div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-3">
        <div
          className={`h-full rounded-full ${tone.bar} transition-[width] duration-700`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
        <span className="absolute inset-y-0 left-[70%] w-[2px] bg-surface" />
        <span className="absolute inset-y-0 left-[90%] w-[2px] bg-surface" />
      </div>
      {showLabels && (
        <div className="relative mt-1.5 h-4 text-[10px] font-bold text-muted">
          <span className="absolute left-0">0%</span>
          <span className="absolute left-[70%] -translate-x-1/2">70%</span>
          <span className="absolute left-[90%] -translate-x-1/2">90%</span>
          <span className="absolute right-0">100%</span>
        </div>
      )}
    </div>
  );
}

export default function AttendanceView({
  courses,
  attendances,
  activeSemester,
  saving,
  onAddAttendance,
  onUpdateAttendance,
  onDeleteAttendance,
  onUpdateCourseTotalClasses,
}: AttendanceViewProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>('ALL');

  // Form state (supports both Add and Edit)
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formCourseId, setFormCourseId] = useState<string>(courses[0]?.id || '');
  const [formDate, setFormDate] = useState<string>(getTodayISO());
  const [formNote, setFormNote] = useState<string>('');

  // Inline Total Classes editor state
  const [editingTotalCourseId, setEditingTotalCourseId] = useState<string | null>(null);
  const [totalClassesInput, setTotalClassesInput] = useState<string>('24');

  // Delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const effectiveSelectedCourseId =
    selectedCourseId !== 'ALL' && !courses.some((c) => c.id === selectedCourseId)
      ? 'ALL'
      : selectedCourseId;

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === effectiveSelectedCourseId) || null,
    [courses, effectiveSelectedCourseId]
  );

  const openAddForm = (defaultCourseId?: string) => {
    setEditingId(null);
    setFormCourseId(
      defaultCourseId ||
        (effectiveSelectedCourseId !== 'ALL' ? effectiveSelectedCourseId : courses[0]?.id || '')
    );
    setFormDate(getTodayISO());
    setFormNote('');
    setShowForm(true);
  };

  const openEditForm = (entry: Attendance) => {
    setEditingId(entry.id);
    setFormCourseId(entry.course_id);
    setFormDate(entry.missed_date);
    setFormNote(entry.note || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCourseId || !formDate) return;

    const ok = editingId
      ? await onUpdateAttendance(editingId, {
          course_id: formCourseId,
          missed_date: formDate,
          note: formNote.trim(),
        })
      : await onAddAttendance({
          course_id: formCourseId,
          missed_date: formDate,
          note: formNote.trim(),
        });

    if (ok) {
      setShowForm(false);
      setEditingId(null);
      setFormNote('');
    }
  };

  const startEditTotalClasses = (course: Course) => {
    setEditingTotalCourseId(course.id);
    setTotalClassesInput(String(course.total_classes || 24));
  };

  const saveTotalClasses = async (courseId: string) => {
    const parsed = parseInt(totalClassesInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 200) {
      await onUpdateCourseTotalClasses(courseId, parsed);
    }
    setEditingTotalCourseId(null);
  };

  const visibleAttendances = useMemo(() => {
    const filtered =
      effectiveSelectedCourseId === 'ALL'
        ? attendances
        : attendances.filter((a) => a.course_id === effectiveSelectedCourseId);
    return [...filtered].sort((a, b) => b.missed_date.localeCompare(a.missed_date));
  }, [attendances, effectiveSelectedCourseId]);

  const computeStats = (course: Course) => {
    const total = course.total_classes || 24;
    const missed = attendances.filter((a) => a.course_id === course.id).length;
    const maxMiss90 = Math.floor(total * 0.1);
    const maxMiss70 = Math.floor(total * 0.3);
    const rem90 = maxMiss90 - missed;
    const rem70 = maxMiss70 - missed;
    const currentPct =
      total > 0 ? Math.max(0, Math.round(((total - missed) / total) * 1000) / 10) : 100;

    return { total, missed, maxMiss90, maxMiss70, rem90, rem70, currentPct };
  };

  // Shared inline "Total classes" editor
  const renderTotalEditor = (course: Course, total: number) =>
    editingTotalCourseId === course.id ? (
      <span className="inline-flex items-center gap-1">
        <input
          type="number"
          min={1}
          max={200}
          value={totalClassesInput}
          onChange={(e) => setTotalClassesInput(e.target.value)}
          className="h-7 w-16 rounded-lg border border-accent-500 bg-surface px-2 text-center text-xs font-bold text-ink ring-4 ring-accent-500/15 focus:outline-none"
          autoFocus
        />
        <button
          onClick={() => saveTotalClasses(course.id)}
          className="grid size-7 cursor-pointer place-items-center rounded-lg bg-accent-600 text-white hover:bg-accent-700"
          title="Save total classes"
        >
          <Check className="size-3.5" />
        </button>
        <button
          onClick={() => setEditingTotalCourseId(null)}
          className="icon-btn icon-btn-danger size-7"
          title="Cancel"
        >
          <X className="size-3.5" />
        </button>
      </span>
    ) : (
      <button
        onClick={() => startEditTotalClasses(course)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-0.5 font-bold text-ink transition-colors hover:bg-surface-3"
        title="Edit total semester classes"
      >
        <span className="tabular-nums">{total}</span>
        <Pencil className="size-3 text-muted" />
      </button>
    );

  const remainingLabel = (rem: number) => (rem >= 0 ? `${rem} left` : `${Math.abs(rem)} over`);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Class attendance"
        subtitle="Log missed classes only — track your 90% and 70% absence margins automatically."
        action={
          <button onClick={() => openAddForm()} disabled={courses.length === 0} className="btn btn-primary">
            <Plus className="size-4" /> Log Missed Class
          </button>
        }
      />

      {/* Course filter pills */}
      {courses.length > 0 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <button
            onClick={() => setSelectedCourseId('ALL')}
            className={`pill ${effectiveSelectedCourseId === 'ALL' ? 'pill-active' : ''}`}
          >
            All Courses ({courses.length})
          </button>
          {courses.map((c) => {
            const active = effectiveSelectedCourseId === c.id;
            const missedCount = attendances.filter((a) => a.course_id === c.id).length;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedCourseId(c.id)}
                className={`pill ${active ? 'pill-active' : ''}`}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                {c.code}
                {missedCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-bold ${
                      active ? 'bg-bg/20 text-bg' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                    }`}
                  >
                    -{missedCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Inline Add / Edit form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card animate-fade-up space-y-4 p-5 ring-2 ring-accent-500/25">
          <div className="flex items-center justify-between">
            <h3 className="section-title">{editingId ? 'Edit Missed Class Record' : 'Log a Missed Class'}</h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="icon-btn"
              aria-label="Close form"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="field-label">Course</label>
              <select value={formCourseId} onChange={(e) => setFormCourseId(e.target.value)} required className="field">
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Date Missed</label>
              <input type="date" required value={formDate} onChange={(e) => setFormDate(e.target.value)} className="field" />
            </div>
            <div>
              <label className="field-label">
                Reason / Note <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                type="text"
                placeholder="e.g., Sick, Overslept, Family"
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                className="field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update Entry' : 'Save Missed Class'}
            </button>
          </div>
        </form>
      )}

      {courses.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title={`No courses found${activeSemester !== 'All' ? ` in ${activeSemester}` : ''}.`}
          text={<>Add your courses first in &ldquo;Courses&rdquo; to track attendance.</>}
        />
      ) : selectedCourse ? (
        /* ---------- Single course focus ---------- */
        (() => {
          const stats = computeStats(selectedCourse);
          const tone = pctTone(stats.currentPct);

          return (
            <div className="space-y-4">
              <div className="card p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className="mt-1.5 size-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: selectedCourse.color }}
                    />
                    <div className="min-w-0">
                      <h3 className="section-title text-xl">
                        {selectedCourse.code}: {selectedCourse.name}
                      </h3>
                      <p className="mt-1 text-xs text-muted">
                        Current standing · {stats.total - stats.missed}/{stats.total} classes attended
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-start rounded-xl border border-line bg-surface-2 py-1.5 pr-1.5 pl-3 text-xs">
                    <BookOpen className="size-4 shrink-0 text-muted" />
                    <span className="text-muted">Total Classes:</span>
                    {renderTotalEditor(selectedCourse, stats.total)}
                  </div>
                </div>

                <div className="mt-6 flex items-end gap-3">
                  <span className={`stat-number text-5xl ${tone.text}`}>{stats.currentPct}%</span>
                  <span className={`mb-2 chip ${tone.text} bg-surface-3`}>{tone.label}</span>
                </div>
                <div className="mt-4">
                  <AttendanceBar pct={stats.currentPct} showLabels />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <MetricCard
                  icon={CalendarX2}
                  label="Days Missed"
                  value={String(stats.missed)}
                  hint={`${stats.missed === 1 ? '1 class' : `${stats.missed} classes`} missed so far`}
                  tone="rose"
                />
                <MetricCard
                  icon={ShieldCheck}
                  label="For 90% Attendance"
                  value={remainingLabel(stats.rem90)}
                  hint={
                    <>
                      Max <strong>{stats.maxMiss90}</strong> {stats.maxMiss90 === 1 ? 'miss' : 'misses'} allowed out of{' '}
                      {stats.total}
                    </>
                  }
                  tone={stats.rem90 >= 0 ? 'emerald' : 'rose'}
                />
                <MetricCard
                  icon={AlertTriangle}
                  label="For 70% Attendance"
                  value={remainingLabel(stats.rem70)}
                  hint={
                    <>
                      Max <strong>{stats.maxMiss70}</strong> {stats.maxMiss70 === 1 ? 'miss' : 'misses'} allowed out of{' '}
                      {stats.total}
                    </>
                  }
                  tone={stats.rem70 >= 0 ? 'amber' : 'rose'}
                />
              </div>
            </div>
          );
        })()
      ) : (
        /* ---------- All courses grid ---------- */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {courses.map((course) => {
            const stats = computeStats(course);
            const tone = pctTone(stats.currentPct);

            return (
              <div key={course.id} className="card card-hover p-5">
                <div className="flex items-start justify-between gap-3">
                  <button
                    onClick={() => setSelectedCourseId(course.id)}
                    className="group flex min-w-0 cursor-pointer items-center gap-2 text-left"
                  >
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: course.color }} />
                    <span className="truncate text-[15px] font-bold transition-colors group-hover:text-accent-700 dark:group-hover:text-accent-300">
                      {course.code}: {course.name}
                    </span>
                  </button>
                  <span className={`stat-number shrink-0 text-2xl leading-none ${tone.text}`}>
                    {stats.currentPct}%
                  </span>
                </div>

                <div className="mt-4">
                  <AttendanceBar pct={stats.currentPct} />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-muted">
                  <span className="flex items-center gap-1">
                    Total Classes: {renderTotalEditor(course, stats.total)}
                  </span>
                  <button
                    onClick={() => openAddForm(course.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <Plus className="size-3.5" /> Log Miss
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-surface-2 text-center">
                  <div className="px-2 py-2.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">Missed</p>
                    <p className="stat-number mt-0.5 text-lg text-rose-600 dark:text-rose-400">{stats.missed}</p>
                  </div>
                  <div className="px-2 py-2.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">90% Max ({stats.maxMiss90})</p>
                    <p
                      className={`stat-number mt-0.5 text-lg ${
                        stats.rem90 >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {remainingLabel(stats.rem90)}
                    </p>
                  </div>
                  <div className="px-2 py-2.5">
                    <p className="text-[10px] font-bold tracking-wide text-muted uppercase">70% Max ({stats.maxMiss70})</p>
                    <p
                      className={`stat-number mt-0.5 text-lg ${
                        stats.rem70 >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {remainingLabel(stats.rem70)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ---------- Missed class log ---------- */}
      <section className="space-y-3 pt-2">
        <h3 className="section-title flex items-center gap-2">
          Missed class log
          <span className="chip chip-neutral">{visibleAttendances.length}</span>
        </h3>

        {visibleAttendances.length === 0 ? (
          <EmptyState
            compact
            icon={PartyPopper}
            title="No missed classes recorded"
            text={<>100% attendance so far! Click &ldquo;Log Missed Class&rdquo; only when you miss a class.</>}
          />
        ) : (
          <div className="card divide-y divide-line overflow-hidden">
            {visibleAttendances.map((entry) => {
              const isConfirming = confirmDeleteId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="grid size-9 shrink-0 place-items-center rounded-xl text-white"
                      style={{ backgroundColor: entry.courses?.color || '#f43f5e' }}
                    >
                      <CalendarX2 className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold">{entry.courses?.code}</span>
                        <PendingBadge item={entry} />
                        <span className="text-xs font-semibold text-muted">
                          {formatDisplayDate(entry.missed_date)}
                        </span>
                      </div>
                      {entry.courses?.name && <p className="truncate text-xs text-muted">{entry.courses.name}</p>}
                      {entry.note && (
                        <p className="mt-0.5 text-xs font-medium text-rose-600 dark:text-rose-300">Note: {entry.note}</p>
                      )}
                    </div>
                  </div>

                  {isConfirming ? (
                    <div className="animate-fade-in flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={async () => {
                          await onDeleteAttendance(entry.id);
                          setConfirmDeleteId(null);
                        }}
                        className="btn btn-sm btn-danger"
                      >
                        Confirm
                      </button>
                      <button onClick={() => setConfirmDeleteId(null)} className="btn btn-sm btn-secondary">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        onClick={() => openEditForm(entry)}
                        title="Edit missed date or note"
                        className="icon-btn icon-btn-accent size-8"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(entry.id)}
                        title="Delete entry"
                        className="icon-btn icon-btn-danger size-8"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// One of the three big numbers on the single-course view
function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: React.ReactNode;
  tone: 'rose' | 'emerald' | 'amber';
}) {
  const tones = {
    rose: { icon: 'bg-rose-50 text-rose-600 dark:bg-rose-500/12 dark:text-rose-400', text: 'text-rose-600 dark:text-rose-400' },
    emerald: {
      icon: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/12 dark:text-emerald-400',
      text: 'text-emerald-600 dark:text-emerald-400',
    },
    amber: { icon: 'bg-amber-50 text-amber-600 dark:bg-amber-500/12 dark:text-amber-400', text: 'text-amber-600 dark:text-amber-400' },
  }[tone];

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-ink-2">{label}</span>
        <span className={`grid size-8 place-items-center rounded-lg ${tones.icon}`}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className={`stat-number mt-3 text-3xl ${tones.text}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}
