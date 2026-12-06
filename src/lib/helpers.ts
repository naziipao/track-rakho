import { AssessmentType } from './types';

export const formatTime12Hour = (time24: string) => {
  if (!time24) return '';
  const [hoursStr, minutes] = time24.split(':');
  let hours = parseInt(hoursStr, 10);
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${ampm}`;
};

// "HH:MM" -> minutes since midnight (used to find the next class)
export const timeToMinutes = (time24: string) => {
  if (!time24) return 0;
  const [h, m] = time24.split(':').map((n) => parseInt(n, 10));
  return (h || 0) * 60 + (m || 0);
};

export const getCountdownBadge = (isoDate: string) => {
  const now = new Date();
  const target = new Date(isoDate);
  const diffMs = target.getTime() - now.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0)
    return {
      label: 'Overdue',
      style: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/12 dark:text-rose-300 dark:ring-rose-500/25',
    };
  if (diffHours < 24)
    return {
      label: `In ${Math.max(1, diffHours)}h`,
      style: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-500/25',
    };
  if (diffDays === 1)
    return {
      label: 'Tomorrow',
      style: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-500/12 dark:text-orange-300 dark:ring-orange-500/25',
    };
  if (diffDays <= 4)
    return {
      label: `In ${diffDays} days`,
      style: 'bg-accent-50 text-accent-700 ring-1 ring-accent-200 dark:bg-accent-500/12 dark:text-accent-300 dark:ring-accent-500/25',
    };
  return {
    label: `In ${diffDays} days`,
    style: 'bg-surface-3 text-ink-2 ring-1 ring-line',
  };
};

// One fixed colour per assessment type, so a Quiz always looks like a Quiz
// no matter which accent theme is picked.
export const TYPE_TONES: Record<AssessmentType, { chip: string; dot: string; soft: string; text: string }> = {
  Quiz: {
    chip: 'bg-sky-50 text-sky-700 dark:bg-sky-400/12 dark:text-sky-300',
    dot: 'bg-sky-500',
    soft: 'bg-sky-50 dark:bg-sky-400/10',
    text: 'text-sky-600 dark:text-sky-300',
  },
  Assignment: {
    chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/12 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    soft: 'bg-emerald-50 dark:bg-emerald-400/10',
    text: 'text-emerald-600 dark:text-emerald-300',
  },
  Midterm: {
    chip: 'bg-amber-50 text-amber-800 dark:bg-amber-400/12 dark:text-amber-300',
    dot: 'bg-amber-500',
    soft: 'bg-amber-50 dark:bg-amber-400/10',
    text: 'text-amber-600 dark:text-amber-300',
  },
  Final: {
    chip: 'bg-rose-50 text-rose-700 dark:bg-rose-400/12 dark:text-rose-300',
    dot: 'bg-rose-500',
    soft: 'bg-rose-50 dark:bg-rose-400/10',
    text: 'text-rose-600 dark:text-rose-300',
  },
};

export const getTypeBadgeColor = (type: string) =>
  TYPE_TONES[type as AssessmentType]?.chip ?? 'bg-surface-3 text-ink-2';
