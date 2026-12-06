'use client';

import React from 'react';
import { Plus, MapPin, User, Trash2, CalendarRange } from 'lucide-react';
import { DAYS_OF_WEEK, Routine } from '@/lib/types';
import { formatTime12Hour, timeToMinutes } from '@/lib/helpers';
import { PendingBadge, EmptyState, PageHeader } from '@/components/ui';

interface RoutineViewProps {
  visibleRoutines: Routine[];
  selectedDay: string;
  setSelectedDay: (day: string) => void;
  todayName: string;
  activeCoursesCount: number;
  onOpenAddRoutine: (day: string) => void;
  onDeleteRoutine: (id: string) => void;
}

export default function RoutineView({
  visibleRoutines,
  selectedDay,
  setSelectedDay,
  todayName,
  activeCoursesCount,
  onOpenAddRoutine,
  onDeleteRoutine,
}: RoutineViewProps) {
  const dayRoutines = visibleRoutines.filter((r) => r.day_of_week === selectedDay);

  // Total hours of class on the selected day (just for the summary line)
  const totalMinutes = dayRoutines.reduce(
    (sum, r) => sum + Math.max(0, timeToMinutes(r.end_time) - timeToMinutes(r.start_time)),
    0
  );
  const hoursLabel =
    totalMinutes >= 60
      ? `${Math.floor(totalMinutes / 60)}h${totalMinutes % 60 ? ` ${totalMinutes % 60}m` : ''}`
      : `${totalMinutes}m`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Schedule"
        title="Weekly routine"
        subtitle="Tap a day to view or manage your scheduled classes."
        action={
          <button
            onClick={() => onOpenAddRoutine(selectedDay)}
            disabled={activeCoursesCount === 0}
            className="btn btn-primary"
          >
            <Plus className="size-4" /> Add Class Slot
          </button>
        }
      />

      {/* Week strip */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-7 sm:px-0">
        {DAYS_OF_WEEK.map((day) => {
          const count = visibleRoutines.filter((r) => r.day_of_week === day).length;
          const isSelected = selectedDay === day;
          const isToday = day === todayName;
          return (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`relative flex min-w-[64px] cursor-pointer flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 transition-all duration-150 active:scale-95 ${
                isSelected
                  ? 'border-transparent bg-ink text-bg shadow-lift'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              <span className="text-[11px] font-bold tracking-[0.1em] uppercase">{day.slice(0, 3)}</span>
              <span className="stat-number text-xl leading-none">{count}</span>
              <span className={`text-[10px] font-semibold ${isSelected ? 'text-bg/60' : 'text-muted'}`}>
                {count === 1 ? 'class' : 'classes'}
              </span>
              {isToday && (
                <span
                  className={`absolute top-2 right-2 size-1.5 rounded-full ${
                    isSelected ? 'bg-accent-300' : 'bg-accent-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-baseline justify-between">
        <h3 className="section-title">
          {selectedDay}
          {selectedDay === todayName && <span className="ml-2 align-middle chip chip-accent">Today</span>}
        </h3>
        {dayRoutines.length > 0 && (
          <span className="text-xs font-semibold text-muted">
            {dayRoutines.length} {dayRoutines.length === 1 ? 'class' : 'classes'} · {hoursLabel}
          </span>
        )}
      </div>

      {dayRoutines.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title={`No classes added for ${selectedDay}.`}
          text={<>Click &ldquo;Add Class Slot&rdquo; above to build your schedule.</>}
        />
      ) : (
        <div className="space-y-3">
          {dayRoutines.map((cls) => (
            <div key={cls.id} className="card card-hover group flex items-stretch overflow-hidden">
              {/* Time block */}
              <div className="flex w-[88px] shrink-0 flex-col items-center justify-center gap-0.5 border-r border-line bg-surface-2 px-2 py-4 text-center sm:w-[104px]">
                <span className="text-sm font-extrabold text-ink tabular-nums">
                  {formatTime12Hour(cls.start_time)}
                </span>
                <span className="h-3 w-px bg-line-strong" />
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {formatTime12Hour(cls.end_time)}
                </span>
              </div>

              <div className="flex min-w-0 flex-1 items-center gap-3 p-4">
                <span
                  className="h-10 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: cls.courses?.color || 'var(--accent-500)' }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold tracking-tight">{cls.courses?.code}</span>
                    {cls.courses?.section && (
                      <span className="chip chip-neutral">Sec {cls.courses.section}</span>
                    )}
                    <PendingBadge item={cls} />
                  </div>
                  <p className="truncate text-sm text-muted">{cls.courses?.name}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-ink-2">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-muted" /> Room {cls.room}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <User className="size-3.5 text-muted" /> {cls.courses?.faculty}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteRoutine(cls.id)}
                  className="icon-btn icon-btn-danger"
                  title="Remove class"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
