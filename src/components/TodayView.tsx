'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Plus,
  MapPin,
  User,
  ArrowRight,
  CalendarCheck2,
  PartyPopper,
  Sparkles,
} from 'lucide-react';
import {
  Assessment,
  AssessmentType,
  ASSESSMENT_TABS,
  ASSESSMENT_TAB_META,
  Routine,
  TabId,
} from '@/lib/types';
import { formatTime12Hour, timeToMinutes, TYPE_TONES } from '@/lib/helpers';
import {
  PendingBadge,
  ConfirmDoneDialog,
  DateTile,
  DoneToggle,
  EmptyState,
  StatusPill,
  TYPE_ICONS,
  TypeChip,
} from '@/components/ui';

interface TodayViewProps {
  todayDateLabel: string;
  todayName: string;
  activeSemester: string;
  pendingCounts: Record<AssessmentType, number>;
  todaysClasses: Routine[];
  upcomingAssessments: Assessment[];
  setActiveTab: (tab: TabId) => void;
  onOpenNoteModal: () => void;
  onToggleDoneAssessment?: (id: string, isDone: boolean) => void;
}

const getGreeting = (hour: number) => {
  if (hour < 5) return 'Burning the midnight oil';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

// How the deadlines on the dashboard are grouped
const DEADLINE_GROUPS: {
  title: string;
  types: AssessmentType[];
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}[] = [
  { title: 'Quizzes', types: ['Quiz'], icon: TYPE_ICONS.Quiz, tone: TYPE_TONES.Quiz.soft + ' ' + TYPE_TONES.Quiz.text },
  {
    title: 'Assignments',
    types: ['Assignment'],
    icon: TYPE_ICONS.Assignment,
    tone: TYPE_TONES.Assignment.soft + ' ' + TYPE_TONES.Assignment.text,
  },
  {
    title: 'Exams',
    types: ['Midterm', 'Final'],
    icon: TYPE_ICONS.Final,
    tone: TYPE_TONES.Midterm.soft + ' ' + TYPE_TONES.Midterm.text,
  },
];

// Small circular progress ring (SVG)
function ProgressRing({ value, total }: { value: number; total: number }) {
  const pct = total > 0 ? value / total : 0;
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[88px] shrink-0">
      <svg viewBox="0 0 80 80" className="size-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="7" className="stroke-surface-3" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="stroke-accent-500 transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="stat-number text-xl text-ink">{Math.round(pct * 100)}%</span>
      </div>
    </div>
  );
}

export default function TodayView({
  todayDateLabel,
  todayName,
  activeSemester,
  pendingCounts,
  todaysClasses,
  upcomingAssessments,
  setActiveTab,
  onOpenNoteModal,
  onToggleDoneAssessment,
}: TodayViewProps) {
  const [confirmDoneItem, setConfirmDoneItem] = useState<Assessment | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Refresh the clock every minute so "Up next" stays correct
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const handleConfirmToggleDone = () => {
    if (!confirmDoneItem) return;
    onToggleDoneAssessment?.(confirmDoneItem.id, !confirmDoneItem.is_done);
    setConfirmDoneItem(null);
  };

  // Work out which class is happening now, or the next one today
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const ongoingClass = todaysClasses.find(
    (c) => timeToMinutes(c.start_time) <= nowMinutes && nowMinutes < timeToMinutes(c.end_time)
  );
  const nextClass = todaysClasses.find((c) => timeToMinutes(c.start_time) > nowMinutes);
  const spotlight = ongoingClass || nextClass;
  const minutesUntilNext = nextClass ? timeToMinutes(nextClass.start_time) - nowMinutes : 0;

  const doneCount = upcomingAssessments.filter((a) => a.is_done).length;
  const dueThisWeek = useMemo(() => {
    const weekAhead = now.getTime() + 7 * 24 * 60 * 60 * 1000;
    return upcomingAssessments.filter((a) => {
      const t = new Date(a.due_date).getTime();
      return !a.is_done && t >= now.getTime() && t <= weekAhead;
    }).length;
  }, [upcomingAssessments, now]);

  const formatWait = (mins: number) => {
    if (mins < 60) return `in ${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `in ${h}h ${m}m` : `in ${h}h`;
  };

  return (
    <div className="space-y-8">
      {/* Greeting header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2 text-accent-700 dark:text-accent-300">
            {todayDateLabel}
            {activeSemester !== 'All' && ` · ${activeSemester}`}
          </p>
          <h1 className="page-title">{getGreeting(now.getHours())}.</h1>
          <p className="mt-2 text-sm text-muted">
            <span className="font-semibold text-ink-2">
              {todaysClasses.length} {todaysClasses.length === 1 ? 'class' : 'classes'}
            </span>{' '}
            today and{' '}
            <span className="font-semibold text-ink-2">{dueThisWeek} due</span> in the next 7 days.
          </p>
        </div>
        <button onClick={onOpenNoteModal} className="btn btn-secondary self-start sm:self-auto">
          <Plus className="size-4" /> Quick Note
        </button>
      </div>

      {/* Bento row: Up next + Progress */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Up next */}
        <div className="relative overflow-hidden rounded-3xl bg-accent-700 p-6 text-white shadow-lift lg:col-span-2 dark:bg-accent-800">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-10 size-56 rounded-full bg-black/10 blur-2xl"
          />
          <div className="relative flex h-full flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-[0.12em] uppercase">
                {ongoingClass ? (
                  <>
                    <span className="relative flex size-2">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-70" />
                      <span className="relative inline-flex size-2 rounded-full bg-white" />
                    </span>
                    In class now
                  </>
                ) : (
                  <>
                    <Clock className="size-3.5" /> Up next
                  </>
                )}
              </span>
              {nextClass && !ongoingClass && (
                <span className="text-sm font-semibold text-white/80">{formatWait(minutesUntilNext)}</span>
              )}
            </div>

            {spotlight ? (
              <div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="font-display text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">
                    {spotlight.courses?.code}
                  </h2>
                  {spotlight.courses?.section && (
                    <span className="text-sm font-semibold text-white/70">Sec {spotlight.courses.section}</span>
                  )}
                </div>
                <p className="mt-1 truncate text-base text-white/85">{spotlight.courses?.name}</p>
                <div className="mt-5 flex flex-wrap gap-2 text-sm font-semibold">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5">
                    <Clock className="size-4 opacity-80" />
                    {formatTime12Hour(spotlight.start_time)} – {formatTime12Hour(spotlight.end_time)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5">
                    <MapPin className="size-4 opacity-80" /> Room {spotlight.room}
                  </span>
                  {spotlight.courses?.faculty && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5">
                      <User className="size-4 opacity-80" /> {spotlight.courses.faculty}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">
                  {todaysClasses.length === 0 ? 'No classes today' : "That's a wrap for today"}
                </h2>
                <p className="mt-1.5 text-white/80">
                  {todaysClasses.length === 0
                    ? 'Enjoy your free time or catch up on notes.'
                    : 'All your classes are done. Time to review or rest.'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Progress */}
        <div className="card flex flex-col justify-between gap-5 p-6">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Progress</p>
            <CalendarCheck2 className="size-4 text-muted" />
          </div>
          <div className="flex items-center gap-5">
            <ProgressRing value={doneCount} total={upcomingAssessments.length} />
            <div>
              <p className="stat-number text-3xl text-ink">
                {doneCount}
                <span className="text-lg text-muted">/{upcomingAssessments.length}</span>
              </p>
              <p className="mt-1 text-xs leading-snug text-muted">
                quizzes, assignments &amp; exams marked done
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Assessment counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ASSESSMENT_TABS.map((type) => {
          const Icon = TYPE_ICONS[type];
          const tone = TYPE_TONES[type];
          return (
            <button
              key={type}
              onClick={() => setActiveTab(type)}
              className="card card-hover group cursor-pointer p-4 text-left"
            >
              <div className="flex items-center justify-between">
                <span className={`grid size-9 place-items-center rounded-xl ${tone.soft} ${tone.text}`}>
                  <Icon className="size-[18px]" />
                </span>
                <ArrowRight className="size-4 -translate-x-1 text-muted opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </div>
              <p className="stat-number mt-4 text-3xl text-ink">{pendingCounts[type]}</p>
              <p className="mt-0.5 text-xs font-semibold text-muted">{ASSESSMENT_TAB_META[type].plural}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-6">
        {/* Today's classes as a timeline */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="section-title">Classes · {todayName}</h3>
            <button onClick={() => setActiveTab('routine')} className="btn-link">
              Full week <ArrowRight className="size-3.5" />
            </button>
          </div>

          {todaysClasses.length === 0 ? (
            <EmptyState
              compact
              icon={PartyPopper}
              title="No classes scheduled today"
              text="Enjoy your free time or catch up on notes."
            />
          ) : (
            <ol className="relative space-y-3 before:absolute before:top-3 before:bottom-3 before:left-[63px] before:w-px before:bg-line">
              {todaysClasses.map((cls) => {
                const isNow = ongoingClass?.id === cls.id;
                const isPast = timeToMinutes(cls.end_time) <= nowMinutes;
                return (
                  <li key={cls.id} className="relative flex gap-4">
                    <div className="w-[42px] shrink-0 pt-3.5 text-right">
                      <p className={`text-xs font-bold tabular-nums ${isPast ? 'text-muted' : 'text-ink'}`}>
                        {formatTime12Hour(cls.start_time).replace(/ (AM|PM)/, '')}
                      </p>
                      <p className="text-[10px] font-semibold text-muted">
                        {formatTime12Hour(cls.start_time).slice(-2)}
                      </p>
                    </div>
                    <span
                      className={`relative z-10 mt-4 size-[11px] shrink-0 rounded-full ring-4 ring-bg ${
                        isNow ? 'animate-pulse' : ''
                      }`}
                      style={{ backgroundColor: cls.courses?.color || 'var(--accent-500)' }}
                    />
                    <div
                      className={`card flex-1 p-4 ${isPast ? 'opacity-60' : ''} ${
                        isNow ? 'ring-2 ring-accent-500/40' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold tracking-tight">{cls.courses?.code}</span>
                            {cls.courses?.section && (
                              <span className="chip chip-neutral h-5">Sec {cls.courses.section}</span>
                            )}
                            <PendingBadge item={cls} />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted">{cls.courses?.name}</p>
                        </div>
                        {isNow && <span className="chip chip-accent">Now</span>}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-ink-2">
                        <span className="flex items-center gap-1.5">
                          <Clock className="size-3.5 text-muted" />
                          {formatTime12Hour(cls.start_time)} – {formatTime12Hour(cls.end_time)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-muted" /> Room {cls.room}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <User className="size-3.5 text-muted" /> {cls.courses?.faculty}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Upcoming deadlines, grouped by kind */}
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="section-title">Deadlines &amp; exams</h3>
            <button
              onClick={() => setActiveTab(upcomingAssessments[0]?.type || 'Quiz')}
              className="btn-link"
            >
              View all ({upcomingAssessments.length}) <ArrowRight className="size-3.5" />
            </button>
          </div>

          {upcomingAssessments.length === 0 ? (
            <EmptyState
              compact
              icon={Sparkles}
              title="All caught up!"
              text="No quizzes, assignments, or exams scheduled."
            />
          ) : (
            <div className="space-y-5">
              {DEADLINE_GROUPS.map((group) => {
                // Pending items first, then by date (the list already comes sorted by date)
                const groupItems = upcomingAssessments
                  .filter((a) => group.types.includes(a.type))
                  .sort((a, b) => Number(Boolean(a.is_done)) - Number(Boolean(b.is_done)));
                if (groupItems.length === 0) return null;

                const pending = groupItems.filter((a) => !a.is_done).length;
                const shown = groupItems.slice(0, 4);
                const hiddenCount = groupItems.length - shown.length;
                const GroupIcon = group.icon;
                // "View all" opens the first tab of this group that has items
                const targetTab = group.types.find((t) => groupItems.some((a) => a.type === t)) || group.types[0];

                return (
                  <div key={group.title}>
                    <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2">
                        <span className={`grid size-7 place-items-center rounded-lg ${group.tone}`}>
                          <GroupIcon className="size-4" />
                        </span>
                        <h4 className="text-sm font-extrabold tracking-tight">{group.title}</h4>
                        <span className="chip chip-neutral h-5">
                          {pending > 0 ? `${pending} pending` : 'All done'}
                        </span>
                      </div>
                      <button onClick={() => setActiveTab(targetTab)} className="btn-link">
                        {hiddenCount > 0 ? `+${hiddenCount} more` : 'Open'} <ArrowRight className="size-3.5" />
                      </button>
                    </div>

                    <div className="card divide-y divide-line overflow-hidden">
                      {shown.map((item) => {
                        const isExam = item.type === 'Midterm' || item.type === 'Final';
                        const isDone = Boolean(item.is_done);
                        return (
                          <div
                            key={item.id}
                            className={`flex gap-4 p-4 transition-colors hover:bg-surface-2 ${
                              isDone ? 'bg-emerald-50/50 dark:bg-emerald-500/[0.04]' : ''
                            }`}
                          >
                            <DateTile isoDate={item.due_date} done={isDone} />

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <h4
                                  className={`flex min-w-0 items-center gap-2 text-sm font-bold ${
                                    isDone ? 'text-muted line-through decoration-1' : ''
                                  }`}
                                >
                                  <span
                                    className="size-2 shrink-0 rounded-full"
                                    style={{
                                      backgroundColor: isDone ? '#10b981' : item.courses?.color || 'var(--accent-500)',
                                    }}
                                  />
                                  <span className="truncate">
                                    {item.courses?.code}
                                    {item.courses?.name ? `: ${item.courses.name}` : ''}
                                  </span>
                                </h4>
                                <StatusPill isoDate={item.due_date} done={isDone} />
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <PendingBadge item={item} />
                                <TypeChip type={item.type} onClick={() => setActiveTab(item.type)} />
                                {(item.type === 'Assignment' || isExam) && item.category && (
                                  <span className="chip chip-accent">{item.category}</span>
                                )}
                                {!isExam && item.title && <span className="chip chip-neutral">{item.title}</span>}
                                {isExam && item.courses?.section && (
                                  <span className="chip chip-neutral">Sec {item.courses.section}</span>
                                )}
                                {item.room && (
                                  <span className="chip chip-neutral">
                                    <MapPin className="size-3" />
                                    {item.room}
                                  </span>
                                )}
                              </div>

                              {item.topics && (
                                <p className="mt-2 text-xs leading-relaxed text-muted">
                                  <span className="font-semibold text-ink-2">Topics:</span> {item.topics}
                                </p>
                              )}

                              <div className="mt-3 flex items-center justify-between gap-2">
                                <p className="text-[11px] font-semibold text-muted">
                                  {new Date(item.due_date).toLocaleString('en-US', {
                                    weekday: 'short',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                  })}
                                </p>
                                {onToggleDoneAssessment && (
                                  <DoneToggle done={isDone} onClick={() => setConfirmDoneItem(item)} />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {confirmDoneItem && (
        <ConfirmDoneDialog
          item={confirmDoneItem}
          onCancel={() => setConfirmDoneItem(null)}
          onConfirm={handleConfirmToggleDone}
        />
      )}
    </div>
  );
}
