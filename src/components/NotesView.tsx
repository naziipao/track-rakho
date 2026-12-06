'use client';

import React from 'react';
import { Plus, Trash2, NotebookPen } from 'lucide-react';
import { Note } from '@/lib/types';
import { PendingBadge, EmptyState, PageHeader } from '@/components/ui';

interface NotesViewProps {
  notes: Note[];
  onOpenAddNote: () => void;
  onDeleteNote: (id: string) => void;
}

export default function NotesView({ notes, onOpenAddNote, onDeleteNote }: NotesViewProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Study & lecture notes"
        subtitle="Save formulas, Drive links, reminders, or quick lecture points."
        action={
          <button onClick={onOpenAddNote} className="btn btn-primary">
            <Plus className="size-4" /> New Note
          </button>
        }
      />

      {notes.length === 0 ? (
        <EmptyState icon={NotebookPen} title="No notes yet." text="Create a note to keep synced across your devices." />
      ) : (
        // Masonry-style columns so short and long notes sit nicely together
        <div className="columns-1 gap-4 md:columns-2 xl:columns-3">
          {notes.map((note) => (
            <article key={note.id} className="card card-hover group mb-4 break-inside-avoid p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="chip chip-accent">{note.course_code}</span>
                  <PendingBadge item={note} />
                </div>
                <button
                  onClick={() => onDeleteNote(note.id)}
                  title="Delete note"
                  className="icon-btn icon-btn-danger size-8 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <h3 className="font-display text-lg leading-snug font-semibold tracking-[-0.01em]">{note.title}</h3>
              <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-ink-2">{note.content}</p>
              <p className="mt-4 border-t border-dashed border-line pt-3 text-[11px] font-semibold text-muted">
                Added {new Date(note.updated_at).toLocaleDateString()}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
