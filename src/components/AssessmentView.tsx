'use client';

import React, { useState } from 'react';
import { Plus, Trash2, MapPin, Pencil, Clock } from 'lucide-react';
import {
  Assessment,
  AssessmentCategory,
  AssessmentType,
  ASSESSMENT_TAB_META,
} from '@/lib/types';
import {
  PendingBadge,
  ConfirmDoneDialog,
  DateTile,
  DoneToggle,
  EmptyState,
  PageHeader,
  StatusPill,
  TYPE_ICONS,
  TypeChip,
} from '@/components/ui';

interface AssessmentViewProps {
  activeType: AssessmentType;
  assessments: Assessment[];
  activeSemester: string;
  activeCoursesCount: number;
  categoryFilter?: AssessmentCategory;
  onChangeCategoryFilter?: (filter: AssessmentCategory) => void;
  onOpenAddAssessment: (type: AssessmentType, category?: AssessmentCategory) => void;
  onEditAssessment: (item: Assessment) => void;
  onDeleteAssessment: (id: string) => void;
  onToggleDoneAssessment?: (id: string, isDone: boolean) => void;
}

export default function AssessmentView({
  activeType,
  assessments,
  activeSemester,
  activeCoursesCount,
  categoryFilter = 'Theory',
  onChangeCategoryFilter,
  onOpenAddAssessment,
  onEditAssessment,
  onDeleteAssessment,
  onToggleDoneAssessment,
}: AssessmentViewProps) {
  const meta = ASSESSMENT_TAB_META[activeType];
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDoneItem, setConfirmDoneItem] = useState<Assessment | null>(null);
  const hasCategories =
    activeType === 'Assignment' || activeType === 'Midterm' || activeType === 'Final';

  const headingText = hasCategories ? `${categoryFilter} ${meta.heading}` : meta.heading;
  const buttonText = hasCategories ? `Add ${categoryFilter} ${activeType}` : meta.buttonLabel;

  const doneCount = assessments.filter((a) => a.is_done).length;
  const HeaderIcon = TYPE_ICONS[activeType];

  const handleConfirmToggleDone = () => {
    if (!confirmDoneItem) return;
    onToggleDoneAssessment?.(confirmDoneItem.id, !confirmDoneItem.is_done);
    setConfirmDoneItem(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <HeaderIcon className="size-3.5" /> Assessments
          </span>
        }
        title={headingText}
        subtitle={meta.subtitle}
        action={
          <button
            onClick={() => onOpenAddAssessment(activeType, hasCategories ? categoryFilter : undefined)}
            disabled={activeCoursesCount === 0}
            className="btn btn-primary"
          >
            <Plus className="size-4" /> {buttonText}
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasCategories && onChangeCategoryFilter ? (
          <div className="segmented">
            {(['Theory', 'Lab'] as AssessmentCategory[]).map((catOption) => (
              <button
                key={catOption}
                onClick={() => onChangeCategoryFilter(catOption)}
                className={`seg-item min-w-[84px] ${categoryFilter === catOption ? 'seg-item-active' : ''}`}
              >
                {catOption}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}

        <span className="text-xs font-semibold text-muted">
          Showing {assessments.length} {assessments.length === 1 ? 'item' : 'items'}
          {activeSemester !== 'All' && ` in ${activeSemester}`}
          {assessments.length > 0 && ` · ${doneCount} done`}
        </span>
      </div>

      {assessments.length === 0 ? (
        <EmptyState
          icon={HeaderIcon}
          title={`No ${headingText.toLowerCase()} added yet.`}
          text={<>Click &ldquo;{buttonText}&rdquo; above to add one.</>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {assessments.map((item) => {
            const isExam = item.type === 'Midterm' || item.type === 'Final';
            const isConfirming = confirmDeleteId === item.id;
            const isDone = Boolean(item.is_done);
            const resolvedCategory: AssessmentCategory = item.category === 'Lab' ? 'Lab' : 'Theory';

            return (
              <div
                key={item.id}
                className={`card card-hover flex flex-col justify-between overflow-hidden ${
                  isDone ? 'bg-emerald-50/40 dark:bg-emerald-500/[0.04]' : ''
                }`}
              >
                <div className="p-5">
                  <div className="flex items-start gap-4">
                    <DateTile isoDate={item.due_date} done={isDone} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={`flex min-w-0 items-center gap-2 text-[15px] leading-snug font-bold ${
                            isDone ? 'text-muted line-through decoration-1' : ''
                          }`}
                        >
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: isDone ? '#10b981' : item.courses?.color || 'var(--accent-500)',
                            }}
                          />
                          <span>
                            {item.courses?.code}
                            {item.courses?.name ? `: ${item.courses.name}` : ''}
                          </span>
                        </h3>
                        <StatusPill isoDate={item.due_date} done={isDone} />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <PendingBadge item={item} />
                        <TypeChip type={item.type} />
                        {(item.type === 'Assignment' || isExam) && (
                          <span className="chip chip-accent">{resolvedCategory}</span>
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
                    </div>
                  </div>

                  {item.topics && (
                    <div className="inset-panel mt-4 px-3.5 py-2.5 text-xs leading-relaxed text-ink-2">
                      <span className="font-bold text-ink">Topics:</span> {item.topics}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                    <Clock className="size-3.5" />
                    {new Date(item.due_date).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>

                  {isConfirming ? (
                    <div className="animate-fade-in flex items-center gap-1.5">
                      <span className="mr-1 text-xs font-bold text-rose-600 dark:text-rose-400">Delete?</span>
                      <button
                        onClick={() => {
                          onDeleteAssessment(item.id);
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
                    <div className="flex items-center gap-1">
                      <DoneToggle done={isDone} onClick={() => setConfirmDoneItem(item)} />
                      <button
                        onClick={() => onEditAssessment(item)}
                        title="Edit"
                        className="icon-btn icon-btn-accent size-8"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(item.id)}
                        title="Delete"
                        className="icon-btn icon-btn-danger size-8"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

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
