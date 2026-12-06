'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Clock,
  FileCheck2,
  ClipboardList,
  BookOpenCheck,
  GraduationCap,
  UserCheck,
  StickyNote,
  Library,
  Sun,
  Moon,
  Lock,
  ChevronDown,
  Menu,
  X,
  Check,
  Layers,
} from 'lucide-react';
import { AssessmentCategory, TabId } from '@/lib/types';
import { COLOR_THEMES, ColorThemeId, THEME_LIST } from '@/lib/themes';

export type CategorizedAssessmentType = 'Assignment' | 'Midterm' | 'Final';

const THEME_STORAGE_KEY = 'track-rakho-theme';
const THEME_EVENT_NAME = 'track-rakho-theme-change';

// Keeps the colour theme in sync between the sidebar, the mobile header
// and the bottom nav (they each call this hook).
function useSyncedColorTheme(
  controlledTheme?: ColorThemeId,
  onSelectControlled?: (theme: ColorThemeId) => void
): [ColorThemeId, (theme: ColorThemeId) => void] {
  const [internalTheme, setInternalTheme] = useState<ColorThemeId>('teal');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ColorThemeId | null;
      if (saved && saved in COLOR_THEMES) {
        setInternalTheme(saved);
      }
    } catch {
      // Ignore storage access errors
    }

    const handleThemeEvent = (e: Event) => {
      const next = (e as CustomEvent<ColorThemeId>).detail;
      if (next && next in COLOR_THEMES) {
        setInternalTheme(next);
      }
    };

    window.addEventListener(THEME_EVENT_NAME, handleThemeEvent);
    return () => window.removeEventListener(THEME_EVENT_NAME, handleThemeEvent);
  }, []);

  const activeTheme = controlledTheme ?? internalTheme;

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
  }, [activeTheme]);

  const selectTheme = (next: ColorThemeId) => {
    setInternalTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
    window.dispatchEvent(new CustomEvent<ColorThemeId>(THEME_EVENT_NAME, { detail: next }));
    onSelectControlled?.(next);
  };

  return [activeTheme, selectTheme];
}

interface PendingCounts {
  Quiz: number;
  Assignment: number;
  Midterm: number;
  Final: number;
}

interface SubCounts {
  Assignment: { Theory: number; Lab: number };
  Midterm: { Theory: number; Lab: number };
  Final: { Theory: number; Lab: number };
}

interface SidebarProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  categoryFilters: Record<CategorizedAssessmentType, AssessmentCategory>;
  onSelectCategorizedAssessment: (
    type: CategorizedAssessmentType,
    category: AssessmentCategory
  ) => void;
  uniqueSemesters: string[];
  activeSemester: string;
  onSelectActiveSemester: (sem: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  colorTheme?: ColorThemeId;
  onSelectColorTheme?: (theme: ColorThemeId) => void;
  onLogout: () => void;
  pendingCounts: PendingCounts;
  subCounts: SubCounts;
}

type MobileHeaderProps = SidebarProps;

interface MobileBottomNavProps {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  pendingCounts: PendingCounts;
  colorTheme?: ColorThemeId;
  categoryFilters?: Record<CategorizedAssessmentType, AssessmentCategory>;
  onSelectCategorizedAssessment?: (
    type: CategorizedAssessmentType,
    category: AssessmentCategory
  ) => void;
  subCounts?: SubCounts;
}

type NavItem = {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey?: keyof PendingCounts;
  categorized?: CategorizedAssessmentType;
};

// Nav items grouped into sections for the sidebar
const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { id: 'today', label: 'Today', icon: CalendarDays },
      { id: 'routine', label: 'Routine', icon: Clock },
    ],
  },
  {
    title: 'Assessments',
    items: [
      { id: 'Quiz', label: 'Quiz', icon: FileCheck2, countKey: 'Quiz' },
      { id: 'Assignment', label: 'Assignment', icon: ClipboardList, countKey: 'Assignment', categorized: 'Assignment' },
      { id: 'Midterm', label: 'Midterm', icon: BookOpenCheck, countKey: 'Midterm', categorized: 'Midterm' },
      { id: 'Final', label: 'Final', icon: GraduationCap, countKey: 'Final', categorized: 'Final' },
    ],
  },
  {
    title: 'Records',
    items: [
      { id: 'attendance', label: 'Attendance', icon: UserCheck },
      { id: 'notes', label: 'Notes', icon: StickyNote },
      { id: 'courses', label: 'Courses', icon: Library },
    ],
  },
];

// Flat list (same order as before) for the mobile bottom bar
const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

// ---------- Brand ----------
function Brand({ onClick, size = 'md' }: { onClick: () => void; size?: 'sm' | 'md' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex cursor-pointer items-center gap-2.5 text-left transition-transform duration-150 active:scale-95"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.svg?v=2"
        alt="Track Rakho"
        className={`${size === 'sm' ? 'size-8' : 'size-9'} shrink-0 rounded-xl object-cover shadow-card ring-1 ring-line`}
      />
      <span className={`leading-none ${size === 'sm' ? 'hidden min-[400px]:block' : ''}`}>
        <span
          className={`block whitespace-nowrap font-display font-semibold tracking-[-0.02em] text-ink ${
            size === 'sm' ? 'text-[17px]' : 'text-[19px]'
          }`}
          style={{ fontVariationSettings: '"opsz" 48' }}
        >
          Track Rakho
        </span>
        {size === 'md' && (
          <span className="mt-1 block text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
            Academic Planner
          </span>
        )}
      </span>
    </button>
  );
}

// ---------- Colour theme picker ----------
function ThemePicker({
  colorTheme,
  onSelectColorTheme,
  align = 'up',
}: {
  colorTheme: ColorThemeId;
  onSelectColorTheme: (theme: ColorThemeId) => void;
  align?: 'up' | 'down';
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Select color theme"
        className="icon-btn"
      >
        <span
          className="size-4 rounded-full ring-2 ring-surface"
          style={{
            background: COLOR_THEMES[colorTheme].swatch,
            boxShadow: `0 0 0 3.5px ${COLOR_THEMES[colorTheme].swatch}33`,
          }}
        />
      </button>

      {open && (
        <div
          className={`animate-fade-in absolute right-0 z-50 w-48 rounded-2xl border border-line bg-surface p-1.5 shadow-pop ${
            align === 'up' ? 'bottom-12' : 'top-11'
          }`}
        >
          <p className="eyebrow px-2.5 pt-1.5 pb-2">Accent colour</p>
          {THEME_LIST.map((t) => {
            const selected = colorTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onSelectColorTheme(t.id);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-sm font-semibold transition-colors ${
                  selected ? 'bg-surface-3 text-ink' : 'text-ink-2 hover:bg-surface-2'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className="size-4 rounded-full" style={{ background: t.swatch }} />
                  {t.label}
                </span>
                {selected && <Check className="size-4 text-ink" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------- Semester switcher ----------
function SemesterSelect({
  uniqueSemesters,
  activeSemester,
  onSelectActiveSemester,
  compact = false,
}: {
  uniqueSemesters: string[];
  activeSemester: string;
  onSelectActiveSemester: (sem: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="relative">
      {!compact && (
        <Layers className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      )}
      <select
        value={activeSemester}
        onChange={(e) => onSelectActiveSemester(e.target.value)}
        aria-label="Active semester"
        className={`w-full cursor-pointer appearance-none truncate rounded-xl border border-line bg-surface-2 font-semibold text-ink transition-colors hover:border-line-strong focus:border-accent-500 focus:ring-4 focus:ring-accent-500/15 focus:outline-none ${
          compact ? 'h-9 max-w-[132px] pr-7 pl-3 text-xs' : 'h-10 pr-9 pl-9 text-sm'
        }`}
      >
        <option value="All">{compact ? 'All Sem' : 'All Semesters'}</option>
        {uniqueSemesters.map((sem) => (
          <option key={sem} value={sem}>
            {sem}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted ${
          compact ? 'right-2 size-3.5' : 'right-3 size-4'
        }`}
      />
    </div>
  );
}

// ---------- Nav list with collapsible Theory / Lab sub-menus ----------
function NavMenuList({
  activeTab,
  setActiveTab,
  categoryFilters,
  onSelectCategorizedAssessment,
  pendingCounts,
  subCounts,
  onItemSelect,
}: {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  categoryFilters: Record<CategorizedAssessmentType, AssessmentCategory>;
  onSelectCategorizedAssessment: (
    type: CategorizedAssessmentType,
    category: AssessmentCategory
  ) => void;
  pendingCounts: PendingCounts;
  subCounts: SubCounts;
  onItemSelect?: () => void;
}) {
  const [expanded, setExpanded] = useState<Record<CategorizedAssessmentType, boolean>>({
    Assignment: activeTab === 'Assignment',
    Midterm: activeTab === 'Midterm',
    Final: activeTab === 'Final',
  });

  // Auto-open the sub-menu of whichever categorized tab is active
  useEffect(() => {
    if (activeTab === 'Assignment' || activeTab === 'Midterm' || activeTab === 'Final') {
      setExpanded((prev) => ({ ...prev, [activeTab]: true }));
    }
  }, [activeTab]);

  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title}>
          <p className="eyebrow px-3 pb-1.5">{section.title}</p>
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badge = item.countKey ? pendingCounts[item.countKey] : 0;
              const isOpen = item.categorized ? expanded[item.categorized] : false;

              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (item.categorized) {
                        setExpanded((prev) => ({
                          ...prev,
                          [item.categorized!]: !prev[item.categorized!],
                        }));
                      } else {
                        setActiveTab(item.id);
                        onItemSelect?.();
                      }
                    }}
                    className={`group relative flex h-10 w-full cursor-pointer items-center justify-between rounded-xl px-3 text-sm font-semibold transition-colors duration-150 ${
                      isActive
                        ? 'bg-accent-50 text-accent-800 dark:bg-accent-500/12 dark:text-accent-200'
                        : 'text-ink-2 hover:bg-surface-3 hover:text-ink'
                    }`}
                  >
                    {isActive && (
                      <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-accent-600 dark:bg-accent-400" />
                    )}
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`size-[18px] shrink-0 ${
                          isActive ? 'text-accent-600 dark:text-accent-300' : 'text-muted group-hover:text-ink-2'
                        }`}
                      />
                      {item.label}
                    </span>

                    <span className="flex items-center gap-1.5">
                      {badge > 0 && (
                        <span
                          className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                            isActive
                              ? 'bg-accent-600 text-white dark:bg-accent-500'
                              : 'bg-surface-3 text-ink-2'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                      {item.categorized && (
                        <ChevronDown
                          className={`size-4 text-muted transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </span>
                  </button>

                  {item.categorized && isOpen && (
                    <div className="animate-fade-in mt-0.5 mb-1 ml-[21px] space-y-0.5 border-l border-line pl-3">
                      {(['Theory', 'Lab'] as AssessmentCategory[]).map((cat) => {
                        const subActive = isActive && categoryFilters[item.categorized!] === cat;
                        const count = subCounts[item.categorized!][cat];

                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              onSelectCategorizedAssessment(item.categorized!, cat);
                              onItemSelect?.();
                            }}
                            className={`flex h-8 w-full cursor-pointer items-center justify-between rounded-lg px-3 text-[13px] font-semibold transition-colors duration-150 ${
                              subActive
                                ? 'bg-ink text-bg'
                                : 'text-ink-2 hover:bg-surface-3 hover:text-ink'
                            }`}
                          >
                            <span>{cat}</span>
                            <span
                              className={`text-[11px] font-bold tabular-nums ${
                                subActive ? 'text-bg/70' : 'text-muted'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

// ---------- Desktop sidebar ----------
export function Sidebar({
  activeTab,
  setActiveTab,
  categoryFilters,
  onSelectCategorizedAssessment,
  uniqueSemesters,
  activeSemester,
  onSelectActiveSemester,
  darkMode,
  onToggleDarkMode,
  colorTheme,
  onSelectColorTheme,
  onLogout,
  pendingCounts,
  subCounts,
}: SidebarProps) {
  const [resolvedTheme, handleSelectTheme] = useSyncedColorTheme(colorTheme, onSelectColorTheme);

  return (
    <aside className="z-30 hidden border-r border-line bg-surface md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 md:flex-col">
      <div className="shrink-0 px-5 pt-6 pb-4">
        <Brand onClick={() => setActiveTab('today')} />
      </div>

      <div className="shrink-0 px-4 pb-2">
        <SemesterSelect
          uniqueSemesters={uniqueSemesters}
          activeSemester={activeSemester}
          onSelectActiveSemester={onSelectActiveSemester}
        />
      </div>

      <NavMenuList
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        categoryFilters={categoryFilters}
        onSelectCategorizedAssessment={onSelectCategorizedAssessment}
        pendingCounts={pendingCounts}
        subCounts={subCounts}
      />

      <div className="flex shrink-0 items-center gap-1 border-t border-line p-3">
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="btn btn-ghost h-9 flex-1 justify-start px-3 text-[13px]"
        >
          {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
          {darkMode ? 'Light mode' : 'Dark mode'}
        </button>
        <ThemePicker colorTheme={resolvedTheme} onSelectColorTheme={handleSelectTheme} align="up" />
        <button type="button" onClick={onLogout} aria-label="Lock app" title="Lock app" className="icon-btn icon-btn-danger">
          <Lock className="size-4" />
        </button>
      </div>
    </aside>
  );
}

// ---------- Mobile top header + slide-over drawer ----------
export function MobileHeader({
  activeTab,
  setActiveTab,
  categoryFilters,
  onSelectCategorizedAssessment,
  uniqueSemesters,
  activeSemester,
  onSelectActiveSemester,
  darkMode,
  onToggleDarkMode,
  colorTheme,
  onSelectColorTheme,
  onLogout,
  pendingCounts,
  subCounts,
}: MobileHeaderProps) {
  const [resolvedTheme, handleSelectTheme] = useSyncedColorTheme(colorTheme, onSelectColorTheme);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-line bg-bg/85 px-3 py-2.5 backdrop-blur-xl md:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="icon-btn text-ink-2"
            >
              <Menu className="size-5" />
            </button>
            <Brand onClick={() => setActiveTab('today')} size="sm" />
          </div>

          <div className="flex min-w-0 items-center gap-0.5">
            <SemesterSelect
              compact
              uniqueSemesters={uniqueSemesters}
              activeSemester={activeSemester}
              onSelectActiveSemester={onSelectActiveSemester}
            />
            <ThemePicker colorTheme={resolvedTheme} onSelectColorTheme={handleSelectTheme} align="down" />
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle dark mode"
              className="icon-btn"
            >
              {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Lock app"
              className="icon-btn icon-btn-danger"
            >
              <Lock className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="animate-fade-in fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="animate-slide-in-left relative z-10 flex h-full w-72 max-w-[84vw] flex-col border-r border-line bg-surface shadow-pop">
            <div className="flex items-center justify-between px-4 pt-5 pb-3">
              <Brand
                onClick={() => {
                  setActiveTab('today');
                  setDrawerOpen(false);
                }}
              />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="icon-btn"
              >
                <X className="size-5" />
              </button>
            </div>

            <NavMenuList
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              categoryFilters={categoryFilters}
              onSelectCategorizedAssessment={onSelectCategorizedAssessment}
              pendingCounts={pendingCounts}
              subCounts={subCounts}
              onItemSelect={() => setDrawerOpen(false)}
            />
          </aside>
        </div>
      )}
    </>
  );
}

// ---------- Mobile bottom nav + Theory/Lab sub-menu ----------
export function MobileBottomNav({
  activeTab,
  setActiveTab,
  pendingCounts,
  colorTheme,
  categoryFilters,
  onSelectCategorizedAssessment,
  subCounts,
}: MobileBottomNavProps) {
  // Called so this component also reacts to theme changes
  useSyncedColorTheme(colorTheme);
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [openSubMenu, setOpenSubMenu] = useState<CategorizedAssessmentType | null>(null);

  useEffect(() => {
    if (activeTab !== 'Assignment' && activeTab !== 'Midterm' && activeTab !== 'Final') {
      setOpenSubMenu(null);
    }
    activeBtnRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeTab]);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      {/* Theory / Lab picker for Assignment, Midterm and Final */}
      {openSubMenu && activeTab === openSubMenu && categoryFilters && onSelectCategorizedAssessment && (
        <div className="animate-fade-in flex items-center gap-2 border-b border-line px-3 py-2">
          <span className="eyebrow shrink-0 pl-1">{openSubMenu}</span>
          <div className="segmented flex-1">
            {(['Theory', 'Lab'] as AssessmentCategory[]).map((cat) => {
              const isSelected = categoryFilters[openSubMenu] === cat;
              const count = subCounts?.[openSubMenu]?.[cat];

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onSelectCategorizedAssessment(openSubMenu, cat);
                    setOpenSubMenu(null);
                  }}
                  className={`seg-item flex-1 ${isSelected ? 'seg-item-active' : ''}`}
                >
                  {cat}
                  {typeof count === 'number' && (
                    <span className="text-[10px] font-bold text-muted tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setOpenSubMenu(null)}
            aria-label="Close sub-menu"
            className="icon-btn size-8"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Scrollable tabs */}
      <div
        className="no-scrollbar flex touch-pan-x items-center gap-1 overflow-x-auto scroll-smooth px-2 py-1.5"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const badge = item.countKey ? pendingCounts[item.countKey] : 0;
          const cat = item.categorized && categoryFilters ? categoryFilters[item.categorized] : null;

          return (
            <button
              key={item.id}
              ref={isActive ? activeBtnRef : null}
              type="button"
              onClick={() => {
                if (item.categorized) {
                  setActiveTab(item.id);
                  setOpenSubMenu((prev) => (prev === item.categorized ? null : item.categorized!));
                } else {
                  setOpenSubMenu(null);
                  setActiveTab(item.id);
                }
              }}
              className={`relative flex min-w-[66px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 transition-colors duration-150 active:scale-95 ${
                isActive ? 'text-accent-700 dark:text-accent-300' : 'text-muted'
              }`}
            >
              <span
                className={`relative grid h-7 w-12 place-items-center rounded-full transition-colors duration-200 ${
                  isActive ? 'bg-accent-100 dark:bg-accent-500/20' : ''
                }`}
              >
                <Icon className="size-[19px]" />
                {badge > 0 && (
                  <span className="absolute -top-1 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent-600 px-1 text-[9px] font-bold text-white ring-2 ring-surface dark:bg-accent-500">
                    {badge}
                  </span>
                )}
              </span>
              <span className="text-[10.5px] font-bold whitespace-nowrap">
                {item.label}
                {isActive && cat ? <span className="font-semibold opacity-70"> · {cat}</span> : null}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
