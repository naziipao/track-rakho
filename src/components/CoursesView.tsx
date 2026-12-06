'use client';

import React from 'react';
import { Plus, Trash2, User, Pencil, Library } from 'lucide-react';
import { Course } from '@/lib/types';
import { PendingBadge, EmptyState, PageHeader } from '@/components/ui';

interface CoursesViewProps {
  courses: Course[];
  uniqueSemesters: string[];
  courseTabFilter: string;
  setCourseTabFilter: (sem: string) => void;
  coursesBySemester: Record<string, Course[]>;
  onOpenAddCourse: (defaultSemester?: string) => void;
  onEditCourse: (course: Course) => void;
  onDeleteCourse: (id: string) => void;
}

export default function CoursesView({
  courses,
  uniqueSemesters,
  courseTabFilter,
  setCourseTabFilter,
  coursesBySemester,
  onOpenAddCourse,
  onEditCourse,
  onDeleteCourse,
}: CoursesViewProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Semester courses"
        subtitle="Your complete course record organized by semester."
        action={
          <button onClick={() => onOpenAddCourse()} className="btn btn-primary">
            <Plus className="size-4" /> Add Course
          </button>
        }
      />

      {uniqueSemesters.length > 0 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <button
            onClick={() => setCourseTabFilter('All')}
            className={`pill ${courseTabFilter === 'All' ? 'pill-active' : ''}`}
          >
            All Semesters ({courses.length})
          </button>
          {uniqueSemesters.map((sem) => (
            <button
              key={sem}
              onClick={() => setCourseTabFilter(sem)}
              className={`pill ${courseTabFilter === sem ? 'pill-active' : ''}`}
            >
              {sem} ({courses.filter((c) => c.semester === sem).length})
            </button>
          ))}
        </div>
      )}

      {Object.keys(coursesBySemester).length === 0 ? (
        <EmptyState
          icon={Library}
          title="No courses added yet."
          text={<>Click &ldquo;Add Course&rdquo; to enter your semester name and enrolled courses.</>}
        />
      ) : (
        <div className="space-y-10">
          {Object.entries(coursesBySemester).map(([semesterName, semCourses]) => (
            <section key={semesterName} className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h3 className="section-title">{semesterName}</h3>
                  <span className="chip chip-neutral">
                    {semCourses.length} {semCourses.length === 1 ? 'Course' : 'Courses'}
                  </span>
                </div>
                <button onClick={() => onOpenAddCourse(semesterName)} className="btn-link">
                  <Plus className="size-3.5" /> Add to {semesterName}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {semCourses.map((course) => (
                  <div key={course.id} className="card card-hover group relative overflow-hidden p-5">
                    {/* Soft colour wash from the course colour */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-12 -right-12 size-36 rounded-full opacity-[0.14] blur-2xl"
                      style={{ backgroundColor: course.color }}
                    />

                    <div className="relative flex items-start justify-between gap-2">
                      <div
                        className="grid size-12 place-items-center rounded-2xl text-white shadow-card"
                        style={{ backgroundColor: course.color }}
                      >
                        <span className="text-[11px] leading-none font-extrabold tracking-tight">
                          {course.code.replace(/[0-9]/g, '').slice(0, 4) || course.code.slice(0, 3)}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          onClick={() => onEditCourse(course)}
                          title="Edit course"
                          className="icon-btn icon-btn-accent size-8"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          onClick={() => onDeleteCourse(course.id)}
                          title="Delete course"
                          className="icon-btn icon-btn-danger size-8"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>

                    <div className="relative mt-4 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold tracking-tight">{course.code}</span>
                      {course.section && <span className="chip chip-neutral">Sec {course.section}</span>}
                      <PendingBadge item={course} />
                    </div>
                    <h4 className="relative mt-1 font-display text-lg leading-snug font-semibold tracking-[-0.01em]">
                      {course.name}
                    </h4>
                    <p className="relative mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-muted">
                      <User className="size-3.5" /> Faculty
                      <strong className="ml-auto font-bold text-ink">{course.faculty}</strong>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
