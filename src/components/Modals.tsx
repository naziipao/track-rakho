'use client';

import React from 'react';
import { X } from 'lucide-react';
import {
  AssessmentCategory,
  AssessmentType,
  Course,
  COURSE_COLORS,
  DAYS_OF_WEEK,
  ModalType,
} from '@/lib/types';

interface ModalsProps {
  activeModal: ModalType;
  onClose: () => void;
  saving: boolean;
  editingCourseId: string | null;
  editingAssessmentId: string | null;
  uniqueSemesters: string[];
  courses: Course[];
  activeCourses: Course[];
  courseForm: {
    semester: string;
    code: string;
    section: string;
    name: string;
    faculty: string;
    color: string;
  };
  setCourseForm: React.Dispatch<
    React.SetStateAction<{
      semester: string;
      code: string;
      section: string;
      name: string;
      faculty: string;
      color: string;
    }>
  >;
  onAddCourse: (e: React.FormEvent) => void;
  routineForm: {
    course_id: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    room: string;
  };
  setRoutineForm: React.Dispatch<
    React.SetStateAction<{
      course_id: string;
      day_of_week: string;
      start_time: string;
      end_time: string;
      room: string;
    }>
  >;
  onAddRoutine: (e: React.FormEvent) => void;
  assessmentForm: {
    course_id: string;
    type: AssessmentType;
    category: AssessmentCategory;
    title: string;
    topics: string;
    due_date: string;
    room: string;
    email_alert: boolean;
  };
  setAssessmentForm: React.Dispatch<
    React.SetStateAction<{
      course_id: string;
      type: AssessmentType;
      category: AssessmentCategory;
      title: string;
      topics: string;
      due_date: string;
      room: string;
      email_alert: boolean;
    }>
  >;
  onAddAssessment: (e: React.FormEvent) => void;
  noteForm: {
    course_code: string;
    title: string;
    content: string;
  };
  setNoteForm: React.Dispatch<
    React.SetStateAction<{
      course_code: string;
      title: string;
      content: string;
    }>
  >;
  onAddNote: (e: React.FormEvent) => void;
}

export default function Modals({
  activeModal,
  onClose,
  saving,
  editingCourseId,
  editingAssessmentId,
  uniqueSemesters,
  courses,
  activeCourses,
  courseForm,
  setCourseForm,
  onAddCourse,
  routineForm,
  setRoutineForm,
  onAddRoutine,
  assessmentForm,
  setAssessmentForm,
  onAddAssessment,
  noteForm,
  setNoteForm,
  onAddNote,
}: ModalsProps) {
  if (!activeModal) return null;

  const isExam = assessmentForm.type === 'Midterm' || assessmentForm.type === 'Final';
  const hasCategory =
    assessmentForm.type === 'Assignment' ||
    assessmentForm.type === 'Midterm' ||
    assessmentForm.type === 'Final';
  const isEditingCourse = Boolean(editingCourseId);
  const isEditingAssessment = Boolean(editingAssessmentId);
  const inputClass =
    'field';

  const categoryLabel =
    assessmentForm.type === 'Assignment' ? 'Assignment Type' : 'Exam Type';

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div
        className="animate-sheet-up max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] border border-line bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-pop sm:max-w-md sm:rounded-[28px] sm:pb-6"
      >
        {/* Grab handle on phones */}
        <div className="mx-auto -mt-2 mb-4 h-1 w-10 rounded-full bg-line-strong sm:hidden" />
        <div className="mb-6 flex items-center justify-between gap-3">
          <h3 className="section-title text-xl">
            {activeModal === 'course' &&
              (isEditingCourse ? 'Edit Course' : 'Add Course to Semester')}
            {activeModal === 'routine' && 'Add Class to Routine'}
            {activeModal === 'assessment' &&
              (isEditingAssessment
                ? isExam
                  ? `Edit ${assessmentForm.category} ${assessmentForm.type} Exam`
                  : `Edit ${assessmentForm.category} ${assessmentForm.type}`
                : isExam
                  ? `Add ${assessmentForm.category} ${assessmentForm.type} Exam`
                  : `Add ${assessmentForm.category} ${assessmentForm.type}`)}
            {activeModal === 'note' && 'Create Quick Note'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="icon-btn bg-surface-3"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* MODAL 1: ADD / EDIT COURSE WITH SEMESTER & SECTION */}
        {activeModal === 'course' && (
          <form onSubmit={onAddCourse} className="space-y-4">
            <div>
              <label className="field-label">
                Semester Name
              </label>
              <input
                type="text"
                required
                list="semester-suggestions"
                placeholder="e.g., Fall 2026, Spring 2026, Semester 4"
                value={courseForm.semester}
                onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })}
                className={inputClass}
              />
              <datalist id="semester-suggestions">
                {uniqueSemesters.map((sem) => (
                  <option key={sem} value={sem} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">
                  Course Code
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., CSE340"
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="field-label">
                  Section
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 01 or 12"
                  value={courseForm.section}
                  onChange={(e) => setCourseForm({ ...courseForm, section: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="field-label">
                Course Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Computer Architecture"
                value={courseForm.name}
                onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="field-label">
                Faculty Initials
              </label>
              <input
                type="text"
                required
                placeholder="e.g., FARS"
                value={courseForm.faculty}
                onChange={(e) => setCourseForm({ ...courseForm, faculty: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="field-label">
                Color Tag
              </label>
              <div className="flex gap-2.5 flex-wrap">
                {COURSE_COLORS.map((color) => (
                  <button
                    type="button"
                    key={color}
                    onClick={() => setCourseForm({ ...courseForm, color })}
                    aria-label={`Color ${color}`}
                    className={`size-8 cursor-pointer rounded-full transition-all duration-150 hover:scale-110 active:scale-90 ${
                      courseForm.color === color ? 'scale-110 ring-2 ring-ink ring-offset-2 ring-offset-surface' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary mt-2 h-12 w-full text-[15px]"
            >
              {saving ? 'Saving...' : isEditingCourse ? 'Update Course' : 'Save Course'}
            </button>
          </form>
        )}

        {/* MODAL 2: ADD ROUTINE */}
        {activeModal === 'routine' && (
          <form onSubmit={onAddRoutine} className="space-y-4">
            <div>
              <label className="field-label">
                Select Course
              </label>
              <select
                value={routineForm.course_id}
                onChange={(e) => setRoutineForm({ ...routineForm, course_id: e.target.value })}
                className={inputClass}
              >
                {activeCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                    {c.section ? ` (Sec ${c.section})` : ''} — {c.name} ({c.faculty})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">
                Day of Week
              </label>
              <select
                value={routineForm.day_of_week}
                onChange={(e) => setRoutineForm({ ...routineForm, day_of_week: e.target.value })}
                className={inputClass}
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">
                  Start Time
                </label>
                <input
                  type="time"
                  required
                  value={routineForm.start_time}
                  onChange={(e) => setRoutineForm({ ...routineForm, start_time: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="field-label">
                  End Time
                </label>
                <input
                  type="time"
                  required
                  value={routineForm.end_time}
                  onChange={(e) => setRoutineForm({ ...routineForm, end_time: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className="field-label">
                Room Number
              </label>
              <input
                type="text"
                required
                placeholder="e.g., UB40203 or Lab-4"
                value={routineForm.room}
                onChange={(e) => setRoutineForm({ ...routineForm, room: e.target.value })}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary mt-2 h-12 w-full text-[15px]"
            >
              {saving ? 'Saving...' : 'Add to Schedule'}
            </button>
          </form>
        )}

        {/* MODAL 3: ADD / EDIT ASSESSMENT */}
        {activeModal === 'assessment' && (
          <form onSubmit={onAddAssessment} className="space-y-4">
            <div>
              <label className="field-label">
                Course
              </label>
              <select
                value={assessmentForm.course_id}
                onChange={(e) => setAssessmentForm({ ...assessmentForm, course_id: e.target.value })}
                className={inputClass}
              >
                {activeCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                    {c.section ? ` (Sec ${c.section})` : ''} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            {hasCategory && (
              <div>
                <label className="field-label">
                  {categoryLabel}
                </label>
                <div className="segmented grid w-full grid-cols-2">
                  {(['Theory', 'Lab'] as AssessmentCategory[]).map((cat) => {
                    const selected = assessmentForm.category === cat;
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => setAssessmentForm({ ...assessmentForm, category: cat })}
                        className={`seg-item h-9 ${selected ? 'seg-item-active' : ''}`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!isExam && (
              <div>
                <label className="field-label">
                  Title / Number
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    assessmentForm.type === 'Quiz'
                      ? 'e.g., Quiz 2'
                      : `e.g., ${assessmentForm.category} Assignment 1`
                  }
                  value={assessmentForm.title}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, title: e.target.value })}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className="field-label">
                {isExam ? 'Exam Date & Time' : 'Date & Time / Deadline'}
              </label>
              <input
                type="datetime-local"
                required
                value={assessmentForm.due_date}
                onChange={(e) => setAssessmentForm({ ...assessmentForm, due_date: e.target.value })}
                className={inputClass}
              />
            </div>

            {isExam && (
              <div>
                <label className="field-label">
                  Room Number <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  type="text"
                  placeholder={
                    assessmentForm.category === 'Lab'
                      ? 'e.g., Computer Lab 3 or Hardware Lab'
                      : 'e.g., UB40203 or Exam Hall 2'
                  }
                  value={assessmentForm.room}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, room: e.target.value })}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className="field-label">
                Syllabus / Topics
              </label>
              <textarea
                rows={isExam ? 3 : 2}
                placeholder={
                  isExam
                    ? assessmentForm.category === 'Lab'
                      ? 'e.g., Lab 1-5, Vivado / SQL / Packet Tracer tasks'
                      : 'e.g., Chapters 1-5, Lectures 1-12'
                    : 'e.g., Linked Lists, Stacks & Queues (Lectures 4-7)'
                }
                value={assessmentForm.topics}
                onChange={(e) => setAssessmentForm({ ...assessmentForm, topics: e.target.value })}
                className={inputClass}
              />
            </div>

            {/* Reminder emails (assignments only) */}
            {assessmentForm.type === 'Assignment' && (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-surface-2 px-4 py-3">
                <span>
                  <span className="block text-sm font-bold text-ink">Email me reminders</span>
                  <span className="block text-xs text-muted">
                    The day before, on the due day, and 3 hours before the deadline
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={assessmentForm.email_alert}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, email_alert: e.target.checked })}
                  className="peer sr-only"
                />
                {/* simple on/off switch */}
                <span className="relative h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-accent-600 peer-focus-visible:ring-4 peer-focus-visible:ring-accent-500/20 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
              </label>
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary mt-2 h-12 w-full text-[15px]"
            >
              {saving
                ? 'Saving...'
                : isEditingAssessment
                  ? `Update ${assessmentForm.type}`
                  : `Save ${assessmentForm.type}`}
            </button>
          </form>
        )}

        {/* MODAL 4: ADD NOTE */}
        {activeModal === 'note' && (
          <form onSubmit={onAddNote} className="space-y-4">
            <div>
              <label className="field-label">
                Course Tag
              </label>
              <select
                value={noteForm.course_code}
                onChange={(e) => setNoteForm({ ...noteForm, course_code: e.target.value })}
                className={inputClass}
              >
                <option value="General">General</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code}
                    {c.section ? ` (Sec ${c.section})` : ''} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">
                Note Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Google Drive Folder / Key Formulas"
                value={noteForm.title}
                onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="field-label">
                Content
              </label>
              <textarea
                rows={4}
                required
                placeholder="Write your notes here..."
                value={noteForm.content}
                onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary mt-2 h-12 w-full text-[15px]"
            >
              {saving ? 'Saving...' : 'Save Note'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}