'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  Assessment,
  AssessmentCategory,
  AssessmentType,
  ASSESSMENT_TABS,
  Attendance,
  Course,
  COURSE_COLORS,
  DAYS_OF_WEEK,
  ModalType,
  Note,
  Routine,
  TabId,
} from '@/lib/types';
import LockScreen from '@/components/LockScreen';
import {
  Sidebar,
  MobileHeader,
  MobileBottomNav,
  CategorizedAssessmentType,
} from '@/components/Sidebar';
import TodayView from '@/components/TodayView';
import RoutineView from '@/components/RoutineView';
import AssessmentView from '@/components/AssessmentView';
import AttendanceView from '@/components/AttendanceView';
import NotesView from '@/components/NotesView';
import CoursesView from '@/components/CoursesView';
import Modals from '@/components/Modals';

const DATA_CACHE_KEY = 'uniflow_data_cache_v1';
const SESSION_HINT_KEY = 'uniflow_session_hint';

// The five tables the planner reads. After a change we only reload the
// table(s) that actually changed instead of all five.
type TableName = 'courses' | 'routines' | 'assessments' | 'notes' | 'attendances';
const ALL_TABLES: TableName[] = ['courses', 'routines', 'assessments', 'notes', 'attendances'];

const queryTable = (table: TableName) => {
  switch (table) {
    case 'courses':
      return supabase.from('courses').select('*').order('code', { ascending: true });
    case 'routines':
      return supabase.from('routines').select('*, courses(*)').order('start_time', { ascending: true });
    case 'assessments':
      return supabase.from('assessments').select('*, courses(*)').order('due_date', { ascending: true });
    case 'notes':
      return supabase.from('notes').select('*').order('updated_at', { ascending: false });
    case 'attendances':
      return supabase.from('attendances').select('*, courses(*)').order('missed_date', { ascending: false });
  }
};

const toDateTimeLocal = (isoString: string) => {
  const d = new Date(isoString);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

export default function AcademicPlanner() {
  // --- AUTH & THEME STATE ---
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // --- NAVIGATION & DATA STATE ---
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [categoryFilters, setCategoryFilters] = useState<
    Record<CategorizedAssessmentType, AssessmentCategory>
  >({
    Assignment: 'Theory',
    Midterm: 'Theory',
    Final: 'Theory',
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const [courses, setCourses] = useState<Course[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);

  // Latest copy of every table, used to write the offline cache even when
  // only one table was reloaded.
  const latestDataRef = useRef<Record<TableName, unknown[]>>({
    courses: [],
    routines: [],
    assessments: [],
    notes: [],
    attendances: [],
  });

  // --- DATE & FILTERS ---
  const [todayName, setTodayName] = useState<string>('Sunday');
  const [todayDateLabel, setTodayDateLabel] = useState<string>('');
  const [selectedDay, setSelectedDay] = useState<string>('Sunday');
  const [activeSemester, setActiveSemester] = useState<string>('All');
  const [courseTabFilter, setCourseTabFilter] = useState<string>('All');

  // --- MODAL & FORM STATES ---
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editingAssessmentId, setEditingAssessmentId] = useState<string | null>(null);

  const [courseForm, setCourseForm] = useState({
    semester: 'Fall 2026',
    code: '',
    section: '',
    name: '',
    faculty: '',
    color: COURSE_COLORS[0],
  });
  const [routineForm, setRoutineForm] = useState({
    course_id: '',
    day_of_week: 'Sunday',
    start_time: '09:00',
    end_time: '10:30',
    room: '',
  });
  const [assessmentForm, setAssessmentForm] = useState({
    course_id: '',
    type: 'Quiz' as AssessmentType,
    category: 'Theory' as AssessmentCategory,
    title: '',
    topics: '',
    due_date: '',
    room: '',
  });
  const [noteForm, setNoteForm] = useState({ course_code: 'General', title: '', content: '' });

  // --- INITIALIZATION (DATE, THEME & INSTANT CACHE HYDRATION) ---
  useEffect(() => {
    const now = new Date();
    const currentDay = DAYS_OF_WEEK[now.getDay()];
    setTodayName(currentDay);
    setSelectedDay(currentDay);
    setTodayDateLabel(
      now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    );
    setRoutineForm((prev) => ({ ...prev, day_of_week: currentDay }));

    const savedTheme = localStorage.getItem('uniflow_theme');
    if (
      savedTheme === 'dark' ||
      (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
    ) {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }

    const savedSemester = localStorage.getItem('uniflow_active_semester');
    if (savedSemester) {
      setActiveSemester(savedSemester);
    }

    try {
      const cachedRaw = localStorage.getItem(DATA_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (Array.isArray(cached.courses)) {
          setCourses(cached.courses);
          if (cached.courses.length > 0) {
            setRoutineForm((prev) => ({
              ...prev,
              course_id: prev.course_id || cached.courses[0].id,
            }));
            setAssessmentForm((prev) => ({
              ...prev,
              course_id: prev.course_id || cached.courses[0].id,
            }));
          }
        }
        if (Array.isArray(cached.routines)) setRoutines(cached.routines);
        if (Array.isArray(cached.assessments)) setAssessments(cached.assessments);
        if (Array.isArray(cached.notes)) setNotes(cached.notes);
        if (Array.isArray(cached.attendances)) setAttendances(cached.attendances);
        ALL_TABLES.forEach((t) => {
          if (Array.isArray(cached[t])) latestDataRef.current[t] = cached[t];
        });
        setLoading(false);
      }
    } catch {
      // Ignore malformed cache
    }

    if (sessionStorage.getItem(SESSION_HINT_KEY) === '1') {
      setIsUnlocked(true);
      setAuthChecking(false);
    }
  }, []);

  // --- BACKEND 1-HOUR SESSION CHECK ---
  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' });
        const data = await res.json();
        const authenticated = Boolean(data.authenticated);
        setIsUnlocked(authenticated);
        if (authenticated) {
          sessionStorage.setItem(SESSION_HINT_KEY, '1');
        } else {
          sessionStorage.removeItem(SESSION_HINT_KEY);
        }
      } catch {
        setIsUnlocked(false);
        sessionStorage.removeItem(SESSION_HINT_KEY);
      } finally {
        setAuthChecking(false);
      }
    };

    checkSession();
    // Only poll while the app is on screen (saves battery and data on phones),
    // and check right away when the user comes back to it.
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') checkSession();
    }, 30_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkSession();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('uniflow_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('uniflow_theme', 'light');
    }
  };

  const handleSelectActiveSemester = (sem: string) => {
    setActiveSemester(sem);
    localStorage.setItem('uniflow_active_semester', sem);
  };

  const handleSelectCategorizedAssessment = (
    type: CategorizedAssessmentType,
    category: AssessmentCategory
  ) => {
    setActiveTab(type);
    setCategoryFilters((prev) => ({ ...prev, [type]: category }));
  };

  const handleChangeCategoryFilter = (
    type: CategorizedAssessmentType,
    category: AssessmentCategory
  ) => {
    setCategoryFilters((prev) => ({ ...prev, [type]: category }));
  };

  const closeModal = () => {
    setActiveModal(null);
    setEditingCourseId(null);
    setEditingAssessmentId(null);
  };

  const openAddCourseModal = (defaultSemester?: string) => {
    setEditingCourseId(null);
    setCourseForm((prev) => ({
      semester: defaultSemester || prev.semester || 'Fall 2026',
      code: '',
      section: '',
      name: '',
      faculty: '',
      color: COURSE_COLORS[(courses.length + 1) % COURSE_COLORS.length],
    }));
    setActiveModal('course');
  };

  const openEditCourseModal = (course: Course) => {
    setEditingCourseId(course.id);
    setCourseForm({
      semester: course.semester || 'Fall 2026',
      code: course.code || '',
      section: course.section || '',
      name: course.name || '',
      faculty: course.faculty || '',
      color: course.color || COURSE_COLORS[0],
    });
    setActiveModal('course');
  };

  const openAssessmentModal = (
    defaultType?: AssessmentType,
    defaultCategory?: AssessmentCategory
  ) => {
    setEditingAssessmentId(null);
    const resolvedType = defaultType || assessmentForm.type;
    const isCategorized =
      resolvedType === 'Assignment' ||
      resolvedType === 'Midterm' ||
      resolvedType === 'Final';

    setAssessmentForm((prev) => ({
      ...prev,
      type: resolvedType,
      category:
        defaultCategory ||
        (isCategorized ? categoryFilters[resolvedType] : prev.category || 'Theory'),
      title: '',
      topics: '',
      due_date: '',
      room: '',
    }));
    setActiveModal('assessment');
  };

  const openEditAssessmentModal = (item: Assessment) => {
    setEditingAssessmentId(item.id);
    setAssessmentForm({
      course_id: item.course_id,
      type: item.type,
      category: item.category === 'Lab' ? 'Lab' : 'Theory',
      title: item.title,
      topics: item.topics || '',
      due_date: toDateTimeLocal(item.due_date),
      room: item.room || '',
    });
    setActiveModal('assessment');
  };

  // --- FETCH DATA (all tables, or only the ones that changed) ---
  const fetchTables = async (tables: TableName[] = ALL_TABLES) => {
    if (!localStorage.getItem(DATA_CACHE_KEY)) {
      setLoading(true);
    }
    try {
      const results = await Promise.all(tables.map((t) => queryTable(t)));

      results.forEach((res, i) => {
        const table = tables[i];
        if (res.error) {
          console.error(`${table} fetch error:`, res.error);
          return;
        }
        if (!res.data) return;
        latestDataRef.current[table] = res.data;

        if (table === 'courses') {
          const data = res.data as Course[];
          setCourses(data);
          if (data.length > 0) {
            setRoutineForm((prev) => ({ ...prev, course_id: prev.course_id || data[0].id }));
            setAssessmentForm((prev) => ({ ...prev, course_id: prev.course_id || data[0].id }));
          }
        } else if (table === 'routines') {
          setRoutines(res.data as Routine[]);
        } else if (table === 'assessments') {
          setAssessments(res.data as Assessment[]);
        } else if (table === 'notes') {
          setNotes(res.data as Note[]);
        } else if (table === 'attendances') {
          setAttendances(res.data as Attendance[]);
        }
      });

      try {
        localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(latestDataRef.current));
      } catch {
        // Ignore storage quota errors
      }
    } catch (error) {
      console.error('Error fetching planner data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllData = () => fetchTables(ALL_TABLES);

  useEffect(() => {
    if (isUnlocked) {
      fetchAllData();
    }
  }, [isUnlocked]);

  // --- DERIVED SEMESTER LIST & ACTIVE COURSES ---
  const uniqueSemesters = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => {
      if (c.semester) set.add(c.semester);
    });
    return Array.from(set);
  }, [courses]);

  const activeCourses = useMemo(() => {
    if (activeSemester === 'All') return courses;
    return courses.filter((c) => c.semester === activeSemester);
  }, [courses, activeSemester]);

  useEffect(() => {
    if (activeCourses.length > 0) {
      setRoutineForm((prev) => ({
        ...prev,
        course_id: activeCourses.some((c) => c.id === prev.course_id)
          ? prev.course_id
          : activeCourses[0].id,
      }));
      setAssessmentForm((prev) => ({
        ...prev,
        course_id: activeCourses.some((c) => c.id === prev.course_id)
          ? prev.course_id
          : activeCourses[0].id,
      }));
    }
  }, [activeCourses]);

  const coursesBySemester = useMemo(() => {
    const grouped: Record<string, Course[]> = {};
    courses.forEach((course) => {
      const sem = course.semester || 'Uncategorized';
      if (courseTabFilter !== 'All' && sem !== courseTabFilter) return;
      if (!grouped[sem]) grouped[sem] = [];
      grouped[sem].push(course);
    });
    return grouped;
  }, [courses, courseTabFilter]);

  // --- BACKEND PIN & LOGOUT HANDLERS ---
  const handleUnlock = async (pin: string) => {
    setIsVerifying(true);
    setPinError(false);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });

      if (res.ok) {
        sessionStorage.setItem(SESSION_HINT_KEY, '1');
        setIsUnlocked(true);
        setPinError(false);
        setPinInput('');
      } else {
        setPinError(true);
        setPinInput('');
      }
    } catch {
      setPinError(true);
      setPinInput('');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } finally {
      sessionStorage.removeItem(SESSION_HINT_KEY);
      localStorage.removeItem(DATA_CACHE_KEY);
      setIsUnlocked(false);
      setPinInput('');
      setPinError(false);
    }
  };

  // --- CRUD HANDLERS ---
  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !courseForm.code.trim() ||
      !courseForm.section.trim() ||
      !courseForm.name.trim() ||
      !courseForm.semester.trim()
    )
      return;
    setSaving(true);
    const cleanSemester = courseForm.semester.trim();

    const payload = {
      semester: cleanSemester,
      code: courseForm.code.toUpperCase().trim(),
      section: courseForm.section.toUpperCase().trim(),
      name: courseForm.name.trim(),
      faculty: courseForm.faculty.toUpperCase().trim(),
      color: courseForm.color,
    };

    const { error } = editingCourseId
      ? await supabase.from('courses').update(payload).eq('id', editingCourseId)
      : await supabase.from('courses').insert([payload]);

    setSaving(false);

    if (error) {
      alert(
        `Could not save course: ${error.message}\n\nMake sure you ran the SQL query in Supabase to add the 'section' column to the 'courses' table.`
      );
      return;
    }

    setCourseForm({
      semester: cleanSemester,
      code: '',
      section: '',
      name: '',
      faculty: '',
      color: COURSE_COLORS[(courses.length + 1) % COURSE_COLORS.length],
    });
    closeModal();
    // Editing a course changes its name/colour inside routines, assessments and
    // attendance too, so reload everything. A brand new course only needs courses.
    fetchTables(editingCourseId ? ALL_TABLES : ['courses']);
  };

  const handleDeleteCourse = async (id: string) => {
    if (
      !confirm(
        'Delete this course? All routines, assessments, and attendance records linked to it will also be removed.'
      )
    )
      return;
    const { error } = await supabase.from('courses').delete().eq('id', id);
    if (error) alert(`Error deleting course: ${error.message}`);
    fetchAllData();
  };

  const handleAddRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineForm.course_id || !routineForm.room.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('routines').insert([routineForm]);
    setSaving(false);
    if (error) {
      alert(`Could not save class slot: ${error.message}`);
      return;
    }
    setRoutineForm({ ...routineForm, room: '' });
    closeModal();
    fetchTables(['routines']);
  };

  const handleDeleteRoutine = async (id: string) => {
    setRoutines((prev) => prev.filter((r) => r.id !== id)); // disappear instantly
    await supabase.from('routines').delete().eq('id', id);
    fetchTables(['routines']);
  };

  const handleAddAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const isExam = assessmentForm.type === 'Midterm' || assessmentForm.type === 'Final';
    const hasCategory = assessmentForm.type === 'Assignment' || isExam;
    const finalTitle = isExam
      ? `${assessmentForm.category} ${assessmentForm.type} Exam`
      : assessmentForm.title.trim();

    if (!assessmentForm.course_id || !finalTitle || !assessmentForm.due_date) return;
    setSaving(true);

    const payload = {
      course_id: assessmentForm.course_id,
      type: assessmentForm.type,
      category: hasCategory ? assessmentForm.category : null,
      title: finalTitle,
      topics: assessmentForm.topics.trim(),
      due_date: new Date(assessmentForm.due_date).toISOString(),
      room: isExam ? assessmentForm.room.trim() || null : null,
    };

    const { error } = editingAssessmentId
      ? await supabase.from('assessments').update(payload).eq('id', editingAssessmentId)
      : await supabase.from('assessments').insert([payload]);

    setSaving(false);
    if (error) {
      alert(`Could not save entry: ${error.message}`);
      return;
    }
    setAssessmentForm({ ...assessmentForm, title: '', topics: '', due_date: '', room: '' });
    closeModal();
    fetchTables(['assessments']);
  };

  const handleDeleteAssessment = async (id: string) => {
    setAssessments((prev) => prev.filter((a) => a.id !== id)); // disappear instantly
    await supabase.from('assessments').delete().eq('id', id);
    fetchTables(['assessments']);
  };

  const handleToggleDoneAssessment = async (id: string, isDone: boolean) => {
    const previous = assessments;
    setAssessments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_done: isDone } : item))
    );

    const { error } = await supabase
      .from('assessments')
      .update({ is_done: isDone })
      .eq('id', id);

    if (error) {
      setAssessments(previous);
      alert(
        `Could not update status: ${error.message}\n\nMake sure you ran the SQL query in Supabase to add the 'is_done' column to the 'assessments' table.`
      );
      return;
    }

    fetchTables(['assessments']);
  };

  const handleAddAttendance = async (payload: {
    course_id: string;
    missed_date: string;
    note: string;
  }) => {
    setSaving(true);
    const { error } = await supabase.from('attendances').insert([
      {
        course_id: payload.course_id,
        missed_date: payload.missed_date,
        note: payload.note || null,
      },
    ]);
    setSaving(false);
    if (error) {
      alert(`Could not save missed class: ${error.message}`);
      return false;
    }
    await fetchTables(['attendances']);
    return true;
  };

  const handleUpdateAttendance = async (
    id: string,
    payload: { course_id: string; missed_date: string; note: string }
  ) => {
    setSaving(true);
    const { error } = await supabase
      .from('attendances')
      .update({
        course_id: payload.course_id,
        missed_date: payload.missed_date,
        note: payload.note || null,
      })
      .eq('id', id);
    setSaving(false);
    if (error) {
      alert(`Could not update entry: ${error.message}`);
      return false;
    }
    await fetchTables(['attendances']);
    return true;
  };

  const handleDeleteAttendance = async (id: string) => {
    setAttendances((prev) => prev.filter((a) => a.id !== id)); // disappear instantly
    await supabase.from('attendances').delete().eq('id', id);
    await fetchTables(['attendances']);
  };

  const handleUpdateCourseTotalClasses = async (courseId: string, totalClasses: number) => {
    const { error } = await supabase
      .from('courses')
      .update({ total_classes: totalClasses })
      .eq('id', courseId);
    if (error) {
      alert(`Could not update total classes: ${error.message}`);
      return;
    }
    await fetchTables(['courses']);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteForm.title.trim() || !noteForm.content.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('notes').insert([noteForm]);
    setSaving(false);
    if (error) {
      alert(`Could not save note: ${error.message}`);
      return;
    }
    setNoteForm({ course_code: 'General', title: '', content: '' });
    closeModal();
    fetchTables(['notes']);
  };

  const handleDeleteNote = async (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id)); // disappear instantly
    await supabase.from('notes').delete().eq('id', id);
    fetchTables(['notes']);
  };

  // --- DERIVED FILTERED DATA ---
  const visibleRoutines = useMemo(() => {
    if (activeSemester === 'All') return routines;
    return routines.filter((r) => r.courses?.semester === activeSemester);
  }, [routines, activeSemester]);

  const visibleAssessments = useMemo(() => {
    if (activeSemester === 'All') return assessments;
    return assessments.filter((a) => a.courses?.semester === activeSemester);
  }, [assessments, activeSemester]);

  const visibleAttendances = useMemo(() => {
    if (activeSemester === 'All') return attendances;
    return attendances.filter((a) => a.courses?.semester === activeSemester);
  }, [attendances, activeSemester]);

  const todaysClasses = useMemo(
    () => visibleRoutines.filter((r) => r.day_of_week === todayName),
    [visibleRoutines, todayName]
  );

  const pendingCounts = useMemo(
    () => ({
      Quiz: visibleAssessments.filter((a) => a.type === 'Quiz').length,
      Assignment: visibleAssessments.filter((a) => a.type === 'Assignment').length,
      Midterm: visibleAssessments.filter((a) => a.type === 'Midterm').length,
      Final: visibleAssessments.filter((a) => a.type === 'Final').length,
    }),
    [visibleAssessments]
  );

  const subCounts = useMemo(() => {
    const buildSubCount = (type: CategorizedAssessmentType) => {
      const items = visibleAssessments.filter((a) => a.type === type);
      return {
        Theory: items.filter((a) => (a.category || 'Theory') === 'Theory').length,
        Lab: items.filter((a) => a.category === 'Lab').length,
      };
    };

    return {
      Assignment: buildSubCount('Assignment'),
      Midterm: buildSubCount('Midterm'),
      Final: buildSubCount('Final'),
    };
  }, [visibleAssessments]);

  const isAssessmentTab = ASSESSMENT_TABS.includes(activeTab as AssessmentType);

  const currentTabAssessments = useMemo(() => {
    if (!isAssessmentTab) return [];
    const byType = visibleAssessments.filter((a) => a.type === activeTab);
    if (
      activeTab === 'Assignment' ||
      activeTab === 'Midterm' ||
      activeTab === 'Final'
    ) {
      const activeCategory = categoryFilters[activeTab];
      return byType.filter((a) => (a.category || 'Theory') === activeCategory);
    }
    return byType;
  }, [visibleAssessments, activeTab, isAssessmentTab, categoryFilters]);

  // --- AUTH LOADING & LOCK SCREEN ---
  if (authChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.svg?v=2"
          alt=""
          className="size-12 animate-pulse rounded-2xl object-cover shadow-lift ring-1 ring-line"
        />
        <p className="text-sm font-semibold text-muted">Loading Track Rakho…</p>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <LockScreen
        pinInput={pinInput}
        setPinInput={(val) => {
          setPinInput(val);
          if (pinError) setPinError(false);
        }}
        pinError={pinError}
        isVerifying={isVerifying}
        onUnlock={handleUnlock}
      />
    );
  }

  const activeCategorizedType =
    activeTab === 'Assignment' || activeTab === 'Midterm' || activeTab === 'Final'
      ? activeTab
      : null;

  // --- MAIN APP SHELL ---
  return (
    <div
      className={`min-h-screen ${
        activeCategorizedType ? 'pb-36' : 'pb-24'
      } md:pb-10 flex flex-col md:flex-row`}
    >
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        categoryFilters={categoryFilters}
        onSelectCategorizedAssessment={handleSelectCategorizedAssessment}
        uniqueSemesters={uniqueSemesters}
        activeSemester={activeSemester}
        onSelectActiveSemester={handleSelectActiveSemester}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        onLogout={handleLogout}
        pendingCounts={pendingCounts}
        subCounts={subCounts}
      />

      <MobileHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        categoryFilters={categoryFilters}
        onSelectCategorizedAssessment={handleSelectCategorizedAssessment}
        uniqueSemesters={uniqueSemesters}
        activeSemester={activeSemester}
        onSelectActiveSemester={handleSelectActiveSemester}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        onLogout={handleLogout}
        pendingCounts={pendingCounts}
        subCounts={subCounts}
      />

      <main className="flex-1 md:pl-64">
        <div key={activeTab} className="animate-fade-up mx-auto max-w-6xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
          {!loading && courses.length === 0 && (
            <div className="relative mb-8 flex flex-col items-start justify-between gap-4 overflow-hidden rounded-3xl bg-accent-700 p-6 text-white shadow-lift sm:flex-row sm:items-center dark:bg-accent-800">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10 blur-2xl"
              />
              <div className="relative">
                <div className="flex items-center gap-2 font-display text-xl font-semibold">
                  <Sparkles className="size-5" /> Welcome to Track Rakho!
                </div>
                <p className="mt-1.5 max-w-lg text-sm text-white/80">
                  Start by adding your semester name and courses (code, section, title, and faculty initials).
                </p>
              </div>
              <button
                onClick={() => openAddCourseModal()}
                className="btn relative shrink-0 bg-white text-accent-800 hover:bg-white/90"
              >
                + Add First Course
              </button>
            </div>
          )}

          {activeTab === 'today' && (
            <TodayView
              todayDateLabel={todayDateLabel}
              todayName={todayName}
              activeSemester={activeSemester}
              pendingCounts={pendingCounts}
              todaysClasses={todaysClasses}
              upcomingAssessments={visibleAssessments}
              setActiveTab={setActiveTab}
              onOpenNoteModal={() => setActiveModal('note')}
              onToggleDoneAssessment={handleToggleDoneAssessment}
            />
          )}

          {activeTab === 'routine' && (
            <RoutineView
              visibleRoutines={visibleRoutines}
              selectedDay={selectedDay}
              setSelectedDay={setSelectedDay}
              todayName={todayName}
              activeCoursesCount={activeCourses.length}
              onOpenAddRoutine={(day) => {
                setRoutineForm((prev) => ({ ...prev, day_of_week: day }));
                setActiveModal('routine');
              }}
              onDeleteRoutine={handleDeleteRoutine}
            />
          )}

          {isAssessmentTab && (
            <AssessmentView
              activeType={activeTab as AssessmentType}
              assessments={currentTabAssessments}
              activeSemester={activeSemester}
              activeCoursesCount={activeCourses.length}
              categoryFilter={
                activeCategorizedType ? categoryFilters[activeCategorizedType] : 'Theory'
              }
              onChangeCategoryFilter={
                activeCategorizedType
                  ? (cat) => handleChangeCategoryFilter(activeCategorizedType, cat)
                  : undefined
              }
              onOpenAddAssessment={openAssessmentModal}
              onEditAssessment={openEditAssessmentModal}
              onDeleteAssessment={handleDeleteAssessment}
              onToggleDoneAssessment={handleToggleDoneAssessment}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceView
              courses={activeCourses}
              attendances={visibleAttendances}
              activeSemester={activeSemester}
              saving={saving}
              onAddAttendance={handleAddAttendance}
              onUpdateAttendance={handleUpdateAttendance}
              onDeleteAttendance={handleDeleteAttendance}
              onUpdateCourseTotalClasses={handleUpdateCourseTotalClasses}
            />
          )}

          {activeTab === 'notes' && (
            <NotesView
              notes={notes}
              onOpenAddNote={() => setActiveModal('note')}
              onDeleteNote={handleDeleteNote}
            />
          )}

          {activeTab === 'courses' && (
            <CoursesView
              courses={courses}
              uniqueSemesters={uniqueSemesters}
              courseTabFilter={courseTabFilter}
              setCourseTabFilter={setCourseTabFilter}
              coursesBySemester={coursesBySemester}
              onOpenAddCourse={openAddCourseModal}
              onEditCourse={openEditCourseModal}
              onDeleteCourse={handleDeleteCourse}
            />
          )}
        </div>
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingCounts={pendingCounts}
        categoryFilters={categoryFilters}
        onSelectCategorizedAssessment={handleSelectCategorizedAssessment}
        subCounts={subCounts}
      />

      <Modals
        activeModal={activeModal}
        onClose={closeModal}
        saving={saving}
        editingCourseId={editingCourseId}
        editingAssessmentId={editingAssessmentId}
        uniqueSemesters={uniqueSemesters}
        courses={courses}
        activeCourses={activeCourses}
        courseForm={courseForm}
        setCourseForm={setCourseForm}
        onAddCourse={handleAddCourse}
        routineForm={routineForm}
        setRoutineForm={setRoutineForm}
        onAddRoutine={handleAddRoutine}
        assessmentForm={assessmentForm}
        setAssessmentForm={setAssessmentForm}
        onAddAssessment={handleAddAssessment}
        noteForm={noteForm}
        setNoteForm={setNoteForm}
        onAddNote={handleAddNote}
      />
    </div>
  );
}