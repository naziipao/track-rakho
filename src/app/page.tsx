'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  ALL_TABLES,
  applyChanges,
  emptySnapshot,
  loadOutbox,
  makeId,
  PendingChange,
  replaceTempId,
  Row,
  RowId,
  saveOutbox,
  sendChange,
  Snapshot,
  TableName,
} from '@/lib/offlineSync';
import {
  checkPinOffline,
  clearUnlocked,
  isUnlockedOffline,
  markUnlocked,
  rememberPin,
} from '@/lib/offlinePin';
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
import { SyncStatusBar } from '@/components/ui';

const DATA_CACHE_KEY = 'uniflow_data_cache_v1';
const SESSION_HINT_KEY = 'uniflow_session_hint';

// After a change we only reload the table(s) that actually changed.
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
  const [pinErrorText, setPinErrorText] = useState<string>('Wrong password');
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
  // Saving is instant now (changes go to the on-device waiting list first)
  const saving = false;

  // --- DATA (works offline) ---
  // serverData = the last copy we got from Supabase (also cached on the device)
  // outbox     = changes made on this device that haven't reached Supabase yet
  // What you see on screen = serverData with the outbox changes laid on top.
  const [serverData, setServerData] = useState<Snapshot>(emptySnapshot);
  const [outbox, setOutbox] = useState<PendingChange[]>([]);
  const serverDataRef = useRef<Snapshot>(emptySnapshot());
  const outboxRef = useRef<PendingChange[]>([]);
  const syncingRef = useRef(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [justSynced, setJustSynced] = useState(false);

  const shownData = useMemo(() => applyChanges(serverData, outbox), [serverData, outbox]);
  const courses = shownData.courses as Course[];
  const routines = shownData.routines as Routine[];
  const assessments = shownData.assessments as Assessment[];
  const attendances = shownData.attendances as Attendance[];
  const notes = shownData.notes as Note[];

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

    // Show the copy saved on this device straight away (this is what makes
    // everything visible offline), plus any changes still waiting to sync.
    try {
      const cachedRaw = localStorage.getItem(DATA_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        const snapshot = emptySnapshot();
        ALL_TABLES.forEach((t) => {
          if (Array.isArray(cached[t])) snapshot[t] = cached[t];
        });
        serverDataRef.current = snapshot;
        setServerData(snapshot);
        setLoading(false);
      }
    } catch {
      // Ignore malformed cache
    }
    const savedOutbox = loadOutbox();
    outboxRef.current = savedOutbox;
    setOutbox(savedOutbox);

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
          clearUnlocked();
        }
      } catch {
        // Couldn't reach the server (offline). Stay unlocked if the PIN was
        // entered within the last hour on this device, otherwise lock.
        const stillUnlocked = isUnlockedOffline();
        setIsUnlocked(stillUnlocked);
        if (!stillUnlocked) sessionStorage.removeItem(SESSION_HINT_KEY);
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

  // --- SAVING DATA ON THE DEVICE ---
  const updateServerData = (next: Snapshot) => {
    serverDataRef.current = next;
    setServerData(next);
    try {
      localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const updateOutbox = (next: PendingChange[]) => {
    outboxRef.current = next;
    setOutbox(next);
    saveOutbox(next);
  };

  // --- FETCH DATA (all tables, or only the ones that changed) ---
  const fetchTables = async (tables: TableName[] = ALL_TABLES) => {
    if (!navigator.onLine) {
      setLoading(false); // offline: keep showing the copy on this device
      return;
    }
    if (!localStorage.getItem(DATA_CACHE_KEY)) {
      setLoading(true);
    }
    try {
      const results = await Promise.all(tables.map((t) => queryTable(t)));
      const next = { ...serverDataRef.current };

      results.forEach((res, i) => {
        const table = tables[i];
        if (res.error) {
          console.error(`${table} fetch error:`, res.error);
          return;
        }
        if (res.data) next[table] = res.data as Row[];
      });

      updateServerData(next);
    } catch (error) {
      console.error('Error fetching planner data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllData = () => fetchTables(ALL_TABLES);

  // --- SYNC: send the waiting changes to Supabase, oldest first ---
  const syncNow = async () => {
    if (syncingRef.current || outboxRef.current.length === 0 || !navigator.onLine) return;
    syncingRef.current = true;
    setIsSyncing(true);

    const changedTables = new Set<TableName>();
    const problems: string[] = [];
    let syncedCount = 0;

    while (outboxRef.current.length > 0) {
      const change = outboxRef.current[0];
      const res = await sendChange(change);

      // No connection (or server busy): stop here, try again later
      if (res.result === 'retry') break;

      let rest = outboxRef.current.slice(1);
      if (res.result === 'done') {
        let saved = change;
        // Number-id tables: the server picked the real id, so swap it in
        if (res.newId !== undefined && change.kind === 'insert') {
          saved = { ...change, rowId: res.newId };
          rest = replaceTempId(rest, change.table, change.rowId, res.newId);
        }
        // Put it in our copy of the server data, so it doesn't flicker
        updateServerData(applyChanges(serverDataRef.current, [saved], false));
        syncedCount++;
      } else {
        problems.push(`• ${change.kind} in ${change.table}: ${res.message}`);
      }

      changedTables.add(change.table);
      if (change.table === 'courses') ALL_TABLES.forEach((t) => changedTables.add(t));
      updateOutbox(rest);
    }

    syncingRef.current = false;
    setIsSyncing(false);

    if (changedTables.size > 0) await fetchTables(Array.from(changedTables));
    if (syncedCount > 0 && outboxRef.current.length === 0) {
      setJustSynced(true);
      setTimeout(() => setJustSynced(false), 3000);
    }
    if (problems.length > 0) {
      alert(
        `Some changes could not be saved to the database, so they were undone:\n\n${problems.join('\n')}`
      );
    }
  };

  // Add a change to the waiting list and try to send it right away
  const queueChange = (
    table: TableName,
    kind: PendingChange['kind'],
    rowId: RowId,
    data?: Record<string, unknown>
  ) => {
    updateOutbox([
      ...outboxRef.current,
      { changeId: makeId(), table, kind, rowId, data, savedAt: new Date().toISOString() },
    ]);
    void syncNow();
  };

  // Keep track of online / offline, and sync when the connection comes back
  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      void syncNow().then(() => fetchAllData());
    };
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    // Also retry every 20 seconds in case a send failed on a weak connection
    const retry = setInterval(() => {
      if (navigator.onLine && outboxRef.current.length > 0) void syncNow();
    }, 20_000);

    void syncNow();
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(retry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isUnlocked) {
      fetchAllData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        const data = await res.json().catch(() => ({}));
        // keep a hashed copy so the PIN also works offline next time
        await rememberPin(pin);
        markUnlocked(data.expiresAt);
        sessionStorage.setItem(SESSION_HINT_KEY, '1');
        setIsUnlocked(true);
        setPinError(false);
        setPinInput('');
      } else {
        setPinErrorText('Wrong password');
        setPinError(true);
        setPinInput('');
      }
    } catch {
      // No internet: check the PIN against the copy saved on this device
      const result = await checkPinOffline(pin);
      if (result === 'ok') {
        markUnlocked();
        sessionStorage.setItem(SESSION_HINT_KEY, '1');
        setIsUnlocked(true);
        setPinError(false);
      } else {
        setPinErrorText(
          result === 'wrong' ? 'Wrong password' : 'Connect to the internet once to use the PIN offline'
        );
        setPinError(true);
      }
      setPinInput('');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch {
      // offline: the server session simply runs out on its own
    } finally {
      sessionStorage.removeItem(SESSION_HINT_KEY);
      clearUnlocked();
      // The data copy and waiting changes stay on the device on purpose,
      // so the app still works offline after you unlock again.
      setIsUnlocked(false);
      setPinInput('');
      setPinError(false);
    }
  };

  // --- CRUD HANDLERS ---
  // Every change goes into the waiting list first (shows instantly, works
  // offline) and is sent to Supabase as soon as there's internet.
  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !courseForm.code.trim() ||
      !courseForm.section.trim() ||
      !courseForm.name.trim() ||
      !courseForm.semester.trim()
    )
      return;
    const cleanSemester = courseForm.semester.trim();

    const payload = {
      semester: cleanSemester,
      code: courseForm.code.toUpperCase().trim(),
      section: courseForm.section.toUpperCase().trim(),
      name: courseForm.name.trim(),
      faculty: courseForm.faculty.toUpperCase().trim(),
      color: courseForm.color,
    };

    if (editingCourseId) {
      queueChange('courses', 'update', editingCourseId, payload);
    } else {
      queueChange('courses', 'insert', makeId(), payload);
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
  };

  const handleDeleteCourse = async (id: string) => {
    if (
      !confirm(
        'Delete this course? All routines, assessments, and attendance records linked to it will also be removed.'
      )
    )
      return;
    queueChange('courses', 'delete', id);
  };

  const handleAddRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineForm.course_id || !routineForm.room.trim()) return;
    queueChange('routines', 'insert', makeId(), { ...routineForm });
    setRoutineForm({ ...routineForm, room: '' });
    closeModal();
  };

  const handleDeleteRoutine = async (id: string) => {
    queueChange('routines', 'delete', id);
  };

  const handleAddAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const isExam = assessmentForm.type === 'Midterm' || assessmentForm.type === 'Final';
    const hasCategory = assessmentForm.type === 'Assignment' || isExam;
    const finalTitle = isExam
      ? `${assessmentForm.category} ${assessmentForm.type} Exam`
      : assessmentForm.title.trim();

    if (!assessmentForm.course_id || !finalTitle || !assessmentForm.due_date) return;

    const payload = {
      course_id: assessmentForm.course_id,
      type: assessmentForm.type,
      category: hasCategory ? assessmentForm.category : null,
      title: finalTitle,
      topics: assessmentForm.topics.trim(),
      due_date: new Date(assessmentForm.due_date).toISOString(),
      room: isExam ? assessmentForm.room.trim() || null : null,
    };

    if (editingAssessmentId) {
      queueChange('assessments', 'update', editingAssessmentId, payload);
    } else {
      queueChange('assessments', 'insert', makeId(), payload);
    }
    setAssessmentForm({ ...assessmentForm, title: '', topics: '', due_date: '', room: '' });
    closeModal();
  };

  const handleDeleteAssessment = async (id: string) => {
    queueChange('assessments', 'delete', id);
  };

  const handleToggleDoneAssessment = async (id: string, isDone: boolean) => {
    queueChange('assessments', 'update', id, { is_done: isDone });
  };

  const handleAddAttendance = async (payload: {
    course_id: string;
    missed_date: string;
    note: string;
  }) => {
    queueChange('attendances', 'insert', makeId(), {
      course_id: payload.course_id,
      missed_date: payload.missed_date,
      note: payload.note || null,
    });
    return true;
  };

  const handleUpdateAttendance = async (
    id: string,
    payload: { course_id: string; missed_date: string; note: string }
  ) => {
    queueChange('attendances', 'update', id, {
      course_id: payload.course_id,
      missed_date: payload.missed_date,
      note: payload.note || null,
    });
    return true;
  };

  const handleDeleteAttendance = async (id: string) => {
    queueChange('attendances', 'delete', id);
  };

  const handleUpdateCourseTotalClasses = async (courseId: string, totalClasses: number) => {
    queueChange('courses', 'update', courseId, { total_classes: totalClasses });
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteForm.title.trim() || !noteForm.content.trim()) return;
    // updated_at = the moment you wrote it (even if it syncs later)
    queueChange('notes', 'insert', makeId(), { ...noteForm, updated_at: new Date().toISOString() });
    setNoteForm({ course_code: 'General', title: '', content: '' });
    closeModal();
  };

  const handleDeleteNote = async (id: string) => {
    queueChange('notes', 'delete', id);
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
        errorText={pinErrorText}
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
          <SyncStatusBar
            online={isOnline}
            waiting={outbox.length}
            syncing={isSyncing}
            justSynced={justSynced}
            onSyncNow={() => void syncNow()}
          />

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