'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Assessment,
  AssessmentCategory,
  AssessmentType,
  ASSESSMENT_TAB_META,
} from '@/lib/types';
import { AssessmentCard, ConfirmDoneDialog, EmptyState, PageHeader, TYPE_ICONS } from '@/components/ui';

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
          {assessments.map((item) => (
            <AssessmentCard
              key={item.id}
              item={item}
              onToggleDone={() => setConfirmDoneItem(item)}
              onEdit={() => onEditAssessment(item)}
              onDelete={() => onDeleteAssessment(item.id)}
            />
          ))}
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
