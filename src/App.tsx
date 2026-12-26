import { useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Repeat2,
  Settings,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { auth, authPersistenceReady, configured, db } from "./firebase";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { createSequentialStudyPlan, getUnscheduledLearningLogs } from "./planner";
import { parseSyllabusText } from "./syllabus";

type ItemType = "subject" | "topic" | "study" | "learning" | "revision" | "settings";
type StudyItem = {
  id: string;
  type: ItemType;
  title: string;
  subject?: string;
  semester?: string;
  semesterCount?: number;
  currentSemester?: number;
  unit?: string;
  topicId?: string;
  sourceTopicId?: string;
  date?: string;
  duration?: number;
  done?: boolean;
  notes?: string;
  startTime?: string;
  createdAt?: number;
  originalDate?: string;
  previousDates?: string[];
  examId?: string;
  examTitle?: string;
  examDate?: string;
};
type Exam = {
  id: string;
  title: string;
  subject: string;
  date: string;
  topicIds: string[];
  preparedTopicIds?: string[];
  subjects?: ExamSubject[];
};
type ExamSubject = {
  subject: string;
  date: string;
  time: string;
  topicIds: string[];
  preparedTopicIds: string[];
};
type ExamSubjectDraft = ExamSubject;
type AdditionalTask = {
  id: string;
  date: string;
  title: string;
  duration: number;
  preferredStartTime: string;
};
type SubjectDraft = {
  id: string;
  name: string;
  preview: string;
  busy: boolean;
};
type SessionUser = User | { uid: "local-device"; email: string };
type NewItem = Omit<StudyItem, "id">;

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const isValidDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};
const getExamSubjects = (exam: Exam): ExamSubject[] => exam.subjects?.length
  ? exam.subjects
  : [{
      subject: exam.subject,
      date: exam.date,
      time: "",
      topicIds: exam.topicIds || [],
      preparedTopicIds: exam.preparedTopicIds || [],
    }];
const sections = [
  ["Overview", LayoutDashboard],
  ["Subjects", BookOpen],
  ["Learning log", GraduationCap],
  ["Timetable", CalendarDays],
  ["Revisions", Repeat2],
  ["Pending", Clock3],
  ["Exams", Target],
  ["Analytics", Clock3],
  ["Settings", Settings],
] as const;
const localItemsKey = "studyflow-local-items";
const localExamsKey = "studyflow-local-exams";

export default function App() {
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [offline, setOffline] = useState(false);
  const [authReady, setAuthReady] = useState(!auth);
  const user: SessionUser | null = offline
    ? { uid: "local-device", email: "Local device" }
    : cloudUser;
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [profileName, setProfileName] = useState(() => localStorage.getItem("studyflow-profile-name") || "");
  const [theme, setTheme] = useState<"dark" | "light">(() => localStorage.getItem("studyflow-theme") === "light" ? "light" : "dark");
  const [showPassword, setShowPassword] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [page, setPage] = useState("Overview");
  const [items, setItems] = useState<StudyItem[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState("");

  const [subjectDrafts, setSubjectDrafts] = useState<SubjectDraft[]>([]);
  const [reviewingDraftId, setReviewingDraftId] = useState<string | null>(null);
  const [semesterCount, setSemesterCount] = useState(1);
  const [currentSemester, setCurrentSemester] = useState(1);
  const [, setSelectedTopic] = useState("");
  const [learningSubject, setLearningSubject] = useState("");
  const [learningTopicId, setLearningTopicId] = useState("");
  const [learningTopicPickerOpen, setLearningTopicPickerOpen] = useState(false);
  const [learningTopicUnit, setLearningTopicUnit] = useState<string | null>(null);
  const [learningDuration, setLearningDuration] = useState(45);
  const [date, setDate] = useState(today());
  const [startTime, setStartTime] = useState("18:00");
  const [availableHours, setAvailableHours] = useState(3);
  const [availableMinutePart, setAvailableMinutePart] = useState(0);
  const [additionalTasks, setAdditionalTasks] = useState<AdditionalTask[]>([]);
  const [additionalTaskTitle, setAdditionalTaskTitle] = useState("");
  const [additionalTaskDuration, setAdditionalTaskDuration] = useState(30);
  const [additionalTaskStartTime, setAdditionalTaskStartTime] = useState("19:00");
  const [notes, setNotes] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [examSubjectDrafts, setExamSubjectDrafts] = useState<Record<string, ExamSubjectDraft>>({});
  const [examPickerSubject, setExamPickerSubject] = useState<string | null>(null);
  const [revisionDates, setRevisionDates] = useState<Record<string, string>>({});
  const [revisionTimes, setRevisionTimes] = useState<Record<string, string>>({});
  const [revisionSelections, setRevisionSelections] = useState<Record<string, Record<string, string[]>>>({});
  const [revisionPicker, setRevisionPicker] = useState<{ examId: string; subject: string } | null>(null);
  const [subjectTopicsPicker, setSubjectTopicsPicker] = useState<string | null>(null);
  const [subjectSyllabusUnit, setSubjectSyllabusUnit] = useState<string | null>(null);
  const [calendarExamOpen, setCalendarExamOpen] = useState<string | null>(null);
  const [calendarExamSubject, setCalendarExamSubject] = useState<string | null>(null);
  const [calendarExamUnit, setCalendarExamUnit] = useState<string | null>(null);
  const [revisionProgressSubject, setRevisionProgressSubject] = useState<string | null>(null);
  const [revisionProgressUnit, setRevisionProgressUnit] = useState<string | null>(null);
  const [analyticsProgressSubject, setAnalyticsProgressSubject] = useState<string | null>(null);
  const [analyticsProgressUnit, setAnalyticsProgressUnit] = useState<string | null>(null);
  const [revisionProgressOpen, setRevisionProgressOpen] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("studyflow-theme", theme);
  }, [theme]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 8000);
  };

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const currentAuth = auth;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    void authPersistenceReady
      .then(() => {
        if (cancelled) return;
        unsubscribe = onAuthStateChanged(currentAuth, (nextUser) => {
          setCloudUser(nextUser);
          setProfileName(nextUser?.displayName || "");
          setAuthReady(true);
          if (nextUser) setOffline(false);
          if (nextUser && db) {
            const profile = doc(db, "users", nextUser.uid, "profiles", "main");
            void getDoc(profile)
              .then((snapshot) => {
                if (snapshot.exists()) {
                  const savedName = String(snapshot.data().name || "");
                  if (savedName && !nextUser.displayName) setProfileName(savedName);
                } else {
                  return setDoc(profile, {
                    name: nextUser.displayName || "",
                    email: nextUser.email || "",
                    createdAt: Date.now(),
                  });
                }
              })
              .catch((error: unknown) => notify(error instanceof Error ? error.message : "Could not load your profile."));
          }
        });
      })
      .catch((error: unknown) => {
        setAuthReady(true);
        notify(error instanceof Error ? error.message : "Could not initialize sign-in.");
      });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    setSelectedTopic("");
    setLearningSubject("");
    setLearningTopicId("");
    setAdditionalTasks([]);
    setAdditionalTaskTitle("");
    setSubjectDrafts([]);
    setReviewingDraftId(null);
    setSemesterCount(1);
    setCurrentSemester(1);
    setNotes("");
    setExamTitle("");
    setExamSubjectDrafts({});
    setExamPickerSubject(null);
    if (!user) {
      setItems([]);
      setExams([]);
      setLoadedOwner(null);
      return;
    }
    setItems([]);
    setExams([]);
    setLoadedOwner(null);
    if (user.uid === "local-device") {
      try {
        const savedItems: unknown = JSON.parse(localStorage.getItem(localItemsKey) || "[]");
        const savedExams: unknown = JSON.parse(localStorage.getItem(localExamsKey) || "[]");
        if (!Array.isArray(savedItems) || !Array.isArray(savedExams)) throw new Error("Invalid local data.");
        setItems(savedItems as StudyItem[]);
        setExams(savedExams as Exam[]);
      } catch {
        setItems([]);
        setExams([]);
        notify("Saved local data could not be read. Starting with an empty workspace.");
      }
      setLoadedOwner(user.uid);
      return;
    }
    if (!db) {
      setItems([]);
      setExams([]);
      setLoadedOwner(user.uid);
      notify("Cloud storage is not configured.");
      return;
    }
    let active = true;
    let itemsReady = false;
    let examsReady = false;
    const markReady = () => {
      if (active && itemsReady && examsReady) setLoadedOwner(user.uid);
    };
    const userItems = collection(db, "users", user.uid, "items");
    const userExams = collection(db, "users", user.uid, "exams");
    const unsubscribeItems = onSnapshot(
      userItems,
      (snapshot) => {
        setItems(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }) as StudyItem));
        itemsReady = true;
        markReady();
      },
      (error) => {
        setItems([]);
        itemsReady = true;
        markReady();
        notify(`Could not load study records: ${error.message}`);
      },
    );
    const unsubscribeExams = onSnapshot(
      userExams,
      (snapshot) => {
        setExams(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }) as Exam));
        examsReady = true;
        markReady();
      },
      (error) => {
        setExams([]);
        examsReady = true;
        markReady();
        notify(`Could not load examinations: ${error.message}`);
      },
    );
    return () => {
      active = false;
      unsubscribeItems();
      unsubscribeExams();
    };
  }, [user?.uid]);

  const savedSemesterCount = items.find((item) => item.type === "settings" && item.title === "semester-settings")?.semesterCount;
  const savedCurrentSemester = items.find((item) => item.type === "settings" && item.title === "semester-settings")?.currentSemester;
  useEffect(() => {
    if (!loadedOwner || loadedOwner !== user?.uid) return;
    const savedCount = Number(savedSemesterCount);
    if (Number.isInteger(savedCount) && savedCount > 0) {
      setSemesterCount(savedCount);
      const savedCurrent = Number(savedCurrentSemester);
      setCurrentSemester(Number.isInteger(savedCurrent) && savedCurrent > 0 ? Math.min(savedCurrent, savedCount) : 1);
    }
  }, [loadedOwner, savedCurrentSemester, savedSemesterCount, user?.uid]);

  useEffect(() => {
    if (user?.uid !== "local-device") return;
    try {
      localStorage.setItem(localItemsKey, JSON.stringify(items));
      localStorage.setItem(localExamsKey, JSON.stringify(exams));
    } catch (error) {
      notify(error instanceof Error ? `Could not persist offline data: ${error.message}` : "Could not persist offline data.");
    }
  }, [user?.uid, items, exams]);

  useEffect(() => {
    if (!user || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const checkReminders = () => {
      const now = Date.now();
      items
        .filter((item) => !item.done && item.date && item.startTime && ["study", "learning", "revision"].includes(item.type))
        .forEach((item) => {
          const reminderAt = new Date(`${item.date}T${item.startTime}:00`).getTime();
          const key = `studyflow-notified-${user.uid}-${item.id}`;
          if (reminderAt <= now && reminderAt > now - 120_000 && !localStorage.getItem(key)) {
            new Notification(item.type === "revision" ? "Revision reminder" : "Study session", {
              body: `${item.title} · ${item.subject || "StudyFlow"}`,
              tag: key,
            });
            localStorage.setItem(key, "1");
          }
        });
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(timer);
  }, [user?.uid, items]);

  const subjects = useMemo(() => {
    const named = new Map<string, StudyItem>();
    items
      .filter((item) => item.type === "subject")
      .forEach((item) => named.set(item.title.toLocaleLowerCase(), item));
    items
      .filter((item) => item.subject?.trim())
      .forEach((item) => {
        const key = item.subject!.trim().toLocaleLowerCase();
        if (!named.has(key)) named.set(key, { id: `legacy-${key}`, type: "subject", title: item.subject! });
      });
    return [...named.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [items]);
  const semesterSetupSaved = Number.isInteger(savedSemesterCount) && savedSemesterCount === semesterCount;
  const semesterLabel = `Semester ${currentSemester}`;
  const semesterSubjects = subjects.filter((subject) => subject.semester === semesterLabel);
  const topics = items.filter((item) => item.type === "topic");
  const upcomingExams = [...exams].filter((exam) => exam.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  const allExams = [...exams].sort((a, b) => a.date.localeCompare(b.date));
  const upcomingRevisions = items
    .filter((item) => item.type === "revision" && !item.done && item.date && item.date >= today())
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const upcomingRevisionGroups = (() => {
    const groups = new Map<string, StudyItem[]>();
    upcomingRevisions.forEach((item) => {
      const key = `${item.date || ""}::${item.examId || item.examTitle || "General"}`;
      groups.set(key, [...(groups.get(key) || []), item]);
    });
    return [...groups.entries()].slice(0, 4).map(([key, group]) => ({
      key,
      date: group[0].date || "",
      examTitle: group[0].examTitle || "Revision",
      subjects: [...new Set(group.map((item) => item.subject).filter((subject): subject is string => Boolean(subject)))],
    }));
  })();
  const recentLearning = items
    .filter((item) => item.type === "learning")
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 4);
  const totalTopicMinutes = items
    .filter((item) => ["study", "learning", "revision"].includes(item.type) && item.done)
    .reduce((sum, item) => sum + (Number(item.duration) || 0), 0);
  const todaysTimetableItems = items.filter((item) =>
    item.date === today() && Boolean(item.startTime) && ["study", "learning"].includes(item.type),
  );
  const todaysFocusSubjects = [...new Set(todaysTimetableItems
    .filter((item) => item.notes !== "Additional timetable task")
    .map((item) => item.subject?.trim())
    .filter((subject): subject is string => Boolean(subject)))];
  const todaysAdditionalTasks = todaysTimetableItems.filter((item) => item.notes === "Additional timetable task");
  const todaysCompletedTasks = todaysTimetableItems.filter((item) => item.done === true).length;
  const scheduled = useMemo(
    () =>
      items
        .filter((item) => ["study", "learning"].includes(item.type))
        .filter((item) => item.date === date && Boolean(item.startTime))
        .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || "")),
    [items, date],
  );
  const topicMap = useMemo(() => new Map(topics.map((topic) => [topic.id, topic])), [topics]);
  const pendingLearningItems = items.filter((item) => item.type === "learning" && !item.done);
  const pendingAdditionalItems = items.filter((item) => item.type === "study" && item.notes === "Additional timetable task" && !item.done);
  const pendingRevisionItems = items.filter((item) => item.type === "revision" && !item.done);
  const pendingExamItems = allExams.flatMap((exam) =>
    getExamSubjects(exam).flatMap((entry) =>
      entry.topicIds
        .filter((topicId) => !entry.preparedTopicIds.includes(topicId) && topicMap.has(topicId))
        .map((topicId) => ({ key: `${exam.id}::${entry.subject}::${topicId}`, exam, subject: entry.subject, topic: topicMap.get(topicId)! })),
    ),
  );
  const pendingTasksCount = pendingLearningItems.length + pendingAdditionalItems.length + additionalTasks.length + pendingRevisionItems.length + pendingExamItems.length;

  async function authenticate(event: React.FormEvent) {
    event.preventDefault();
    setAuthError("");
    if (!auth) {
      setAuthError("Cloud sign-in is unavailable until the publisher configures the shared Firebase project.");
      return;
    }
    setBusy(true);
    try {
      if (authMode === "signup") {
        const name = signupName.trim();
        if (!name) throw new Error("Enter your name to create your account.");
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name });
        setProfileName(name);
        if (db) await setDoc(doc(db, "users", credential.user.uid, "profiles", "main"), {
          name, email: credential.user.email || email.trim(), createdAt: Date.now(),
        }, { merge: true });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not authenticate.");
    } finally {
      setBusy(false);
    }
  }



  async function addItem(data: NewItem): Promise<string> {
    if (!user) throw new Error("Sign in or continue offline first.");
    if (user.uid === "local-device") {
      const id = crypto.randomUUID();
      setItems((current) => [{ ...data, id }, ...current]);
      return id;
    }
    if (!db) throw new Error("Cloud storage is not configured.");
    const ref = await addDoc(collection(db, "users", user.uid, "items"), data);
    return ref.id;
  }

  async function updateItem(id: string, patch: Partial<StudyItem>): Promise<boolean> {
    if (!user) return false;
    try {
      const currentItem = items.find((item) => item.id === id);
      if (user.uid === "local-device") {
        setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      } else {
        if (!db) throw new Error("Cloud storage is not configured.");
        const data = { ...patch };
        delete data.id;
        await updateDoc(doc(db, "users", user.uid, "items", id), data);
      }

      // A learning-log completion updates the matching syllabus topic as well.
      if (currentItem?.type === "learning" && currentItem.topicId && typeof patch.done === "boolean") {
        const hasCompletedLearningLog = items.some((entry) =>
          entry.type === "learning" &&
          entry.topicId === currentItem.topicId &&
          (entry.id === id ? patch.done === true : entry.done === true),
        );
        const linkedTopic = items.find((entry) => entry.id === currentItem.topicId && entry.type === "topic");
        if (linkedTopic && linkedTopic.done !== hasCompletedLearningLog) {
          await updateItem(linkedTopic.id, { done: hasCompletedLearningLog });
        }
      }
      return true;
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update the record.");
      return false;
    }
  }

  async function deleteItem(item: StudyItem) {
    if (!user || !window.confirm(`Delete “${item.title}”? This cannot be undone.`)) return;
    try {
      if (user.uid === "local-device") {
        setItems((current) => current.filter((entry) => entry.id !== item.id));
      } else {
        if (!db) throw new Error("Cloud storage is not configured.");
        await deleteDoc(doc(db, "users", user.uid, "items", item.id));
      }
      if (item.type === "learning" && item.topicId) {
        const hasOtherCompletedLog = items.some((entry) =>
          entry.id !== item.id &&
          entry.type === "learning" &&
          entry.topicId === item.topicId &&
          entry.done === true,
        );
        const linkedTopic = items.find((entry) => entry.id === item.topicId && entry.type === "topic");
        if (linkedTopic && linkedTopic.done !== hasOtherCompletedLog) {
          await updateItem(linkedTopic.id, { done: hasOtherCompletedLog });
        }
      }
      notify("Deleted.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not delete the record.");
    }
  }

  function addSubjectDraft() {
    setSubjectDrafts((current) => [...current, { id: crypto.randomUUID(), name: "", preview: "", busy: false }]);
  }

  function updateSubjectDraft(id: string, patch: Partial<SubjectDraft>) {
    setSubjectDrafts((current) => current.map((draft) => draft.id === id ? { ...draft, ...patch } : draft));
  }

  function getExamDraft(subject: string): ExamSubjectDraft {
    return examSubjectDrafts[subject] || {
      subject,
      date: "",
      time: "",
      topicIds: [],
      preparedTopicIds: [],
    };
  }

  function updateExamDraft(subject: string, patch: Partial<ExamSubjectDraft>) {
    setExamSubjectDrafts((current) => ({
      ...current,
      [subject]: {
        ...(current[subject] || { subject, date: "", time: "", topicIds: [], preparedTopicIds: [] }),
        ...patch,
      },
    }));
  }

  function toggleExamUnit(subject: string, unitTopics: StudyItem[], selected: boolean) {
    const draft = getExamDraft(subject);
    const topicIds = new Set(draft.topicIds);
    for (const topic of unitTopics) {
      if (selected) topicIds.add(topic.id);
      else topicIds.delete(topic.id);
    }
    const preparedTopicIds = new Set(draft.preparedTopicIds);
    if (!selected) unitTopics.forEach((topic) => preparedTopicIds.delete(topic.id));
    updateExamDraft(subject, { topicIds: [...topicIds], preparedTopicIds: [...preparedTopicIds] });
  }

  function toggleExamTopic(subject: string, topicId: string, selected: boolean) {
    const draft = getExamDraft(subject);
    const topicIds = new Set(draft.topicIds);
    if (selected) topicIds.add(topicId);
    else topicIds.delete(topicId);
    const preparedTopicIds = new Set(draft.preparedTopicIds);
    if (!selected) preparedTopicIds.delete(topicId);
    updateExamDraft(subject, { topicIds: [...topicIds], preparedTopicIds: [...preparedTopicIds] });
  }

  async function saveSubjectDraft(draft: SubjectDraft, importSyllabus: boolean) {
    const name = draft.name.trim();
    if (!name) {
      notify("Enter a subject name first.");
      return;
    }
    if (items.some((entry) => entry.type === "subject" && entry.semester === semesterLabel && entry.title.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      notify("That subject already exists in this semester.");
      return;
    }
    const extractedTopics = importSyllabus
      ? parseSyllabusText(draft.preview).flatMap((unit) => unit.topics.map((title) => ({ title, unit: unit.title }))).slice(0, 250)
      : [];
    if (importSyllabus && !extractedTopics.length) {
      notify("No topic-like lines were found. Review the text or save the subject without importing.");
      return;
    }
    try {
      await addItem({ type: "subject", title: name, semester: semesterLabel, createdAt: Date.now() });
      for (const [index, topic] of extractedTopics.entries()) {
        await addItem({
          type: "topic",
          title: topic.title,
          subject: name,
          unit: topic.unit,
          duration: 45,
          done: false,
          createdAt: Date.now() + index,
        });
      }
      setSubjectDrafts((current) => current.filter((entry) => entry.id !== draft.id));
      setReviewingDraftId(null);
      notify(importSyllabus ? `Subject added with ${extractedTopics.length} reviewed topic(s).` : "Subject added.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save this subject.");
    }
  }

  async function saveSemesterSetup() {
    if (!Number.isInteger(semesterCount) || semesterCount < 1 || semesterCount > 20) {
      notify("Enter a total number of semesters from 1 to 20.");
      return;
    }
    const settings = items.find((item) => item.type === "settings" && item.title === "semester-settings");
    const nextCurrentSemester = Math.min(currentSemester, semesterCount);
    try {
      const saved = settings
        ? await updateItem(settings.id, { semesterCount, currentSemester: nextCurrentSemester })
        : await addItem({ type: "settings", title: "semester-settings", semesterCount, currentSemester: nextCurrentSemester, createdAt: Date.now() });
      if (saved === false) return;
      setCurrentSemester(nextCurrentSemester);
      notify("Semester setup saved.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save semester setup.");
    }
  }

  async function selectCurrentSemester(nextSemester: number) {
    const settings = items.find((item) => item.type === "settings" && item.title === "semester-settings");
    if (!settings || nextSemester < 1 || nextSemester > semesterCount) return;
    if (!await updateItem(settings.id, { currentSemester: nextSemester })) return;
    setCurrentSemester(nextSemester);
    setSubjectDrafts([]);
    setReviewingDraftId(null);
  }

  async function renameSubject(subject: StudyItem) {
    if (subject.id.startsWith("legacy-")) {
      notify("Add this existing subject above to manage its semester.");
      return;
    }
    const title = window.prompt("Subject name", subject.title);
    if (title === null || !title.trim()) return;
    if (items.some((entry) => entry.type === "subject" && entry.id !== subject.id && entry.title.toLocaleLowerCase() === title.trim().toLocaleLowerCase())) {
      notify("Another subject already has that name.");
      return;
    }
    const nextSemester = window.prompt("Semester", subject.semester || "");
    if (nextSemester === null) return;
    try {
      if (!await updateItem(subject.id, { title: title.trim(), semester: nextSemester.trim() })) return;
      const related = items.filter((item) => item.subject === subject.title && item.id !== subject.id);
      const results = await Promise.all(related.map((item) => updateItem(item.id, { subject: title.trim() })));
      if (results.some((success) => !success)) return;
      notify("Subject updated.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update the subject.");
    }
  }

  async function deleteSubject(subject: StudyItem) {
    const related = items.filter((item) => item.subject === subject.title && item.id !== subject.id);
    if (!window.confirm(`Delete ${subject.title} and its ${related.length} related record(s)?`)) return;
    try {
      await Promise.all(related.map((item) => deleteItemWithoutConfirm(item)));
      if (!subject.id.startsWith("legacy-")) await deleteItemWithoutConfirm(subject);
      notify("Subject and related records deleted.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not delete the subject.");
    }
  }

  async function deleteItemWithoutConfirm(item: StudyItem) {
    if (!user) throw new Error("No active user.");
    if (user.uid === "local-device") {
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      return;
    }
    if (!db) throw new Error("Cloud storage is not configured.");
    await deleteDoc(doc(db, "users", user.uid, "items", item.id));
  }

  async function editTopic(topic: StudyItem) {
    const title = window.prompt("Topic name", topic.title);
    if (title === null || !title.trim()) return;
    const subject = window.prompt("Subject", topic.subject || "");
    if (subject === null || !subject.trim()) return;
    const unit = window.prompt("Unit", topic.unit || "");
    if (unit === null) return;
    const value = window.prompt("Estimated study time in minutes", String(topic.duration || 45));
    if (value === null) return;
    const nextDuration = Number(value);
    if (!Number.isFinite(nextDuration) || nextDuration < 5) {
      notify("Duration must be at least five minutes.");
      return;
    }
    try {
      if (!await updateItem(topic.id, { title: title.trim(), subject: subject.trim(), unit: unit.trim(), duration: nextDuration })) return;
      notify("Topic updated.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update topic.");
    }
  }

  function toggleRevisionTopic(examId: string, subject: string, topicId: string, checked: boolean) {
    setRevisionSelections((current) => {
      const examSelection = current[examId] || {};
      const selected = new Set(examSelection[subject] || []);
      if (checked) selected.add(topicId);
      else selected.delete(topicId);
      return { ...current, [examId]: { ...examSelection, [subject]: [...selected] } };
    });
  }

  async function scheduleExamRevisions(exam: Exam) {
    const selectedBySubject = revisionSelections[exam.id] || {};
    const revisionDate = revisionDates[exam.id] || today();
    const revisionTime = revisionTimes[exam.id] || "18:00";
    const chosen = getExamSubjects(exam).flatMap((entry) =>
      (selectedBySubject[entry.subject] || []).map((topicId) => ({ entry, topicId })),
    );
    if (!chosen.length) {
      notify("Choose at least one subject topic to schedule.");
      return;
    }
    try {
      for (const { entry, topicId } of chosen) {
        const topic = topicMap.get(topicId);
        if (!topic) continue;
        await addItem({
          type: "revision",
          title: topic.title,
          subject: entry.subject,
          topicId,
          examId: exam.id,
          examTitle: exam.title,
          examDate: entry.date || exam.date,
          date: revisionDate,
          startTime: revisionTime,
          duration: Number(topic.duration) || 45,
          done: false,
          createdAt: Date.now(),
        });
      }
      setRevisionSelections((current) => ({ ...current, [exam.id]: {} }));
      notify(`Scheduled ${chosen.length} revision topic(s) for ${revisionDate}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not schedule these revisions.");
    }
  }

  async function saveLearningLog() {
    const topic = topicMap.get(learningTopicId);
    if (!learningSubject || !topic || topic.subject !== learningSubject) {
      notify("Choose a subject and one of its syllabus topics.");
      return;
    }
    if (!date || !Number.isFinite(learningDuration) || learningDuration < 5) {
      notify("Choose a date and a learning time of at least five minutes.");
      return;
    }
    try {
      await addItem({
        type: "learning",
        title: topic.title,
        subject: learningSubject,
        topicId: topic.id,
        date,
        duration: learningDuration,
        notes: notes.trim(),
        done: false,
        createdAt: Date.now(),
      });
      setNotes("");
      notify("Learning log saved. It is ready to add to your timetable.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save this learning log.");
    }
  }

  function addAdditionalTask() {
    const title = additionalTaskTitle.trim();
    if (!title) {
      notify("Enter a name for the additional task.");
      return;
    }
    if (!Number.isFinite(additionalTaskDuration) || additionalTaskDuration < 5) {
      notify("Additional tasks must be at least five minutes.");
      return;
    }
    setAdditionalTasks((current) => [
      ...current,
      { id: crypto.randomUUID(), date, title, duration: additionalTaskDuration, preferredStartTime: additionalTaskStartTime },
    ]);
    setAdditionalTaskTitle("");
  }

  async function generatePlan() {
    const availableMinutes = availableHours * 60 + availableMinutePart;
    if (!Number.isInteger(availableHours) || availableHours < 0 || availableHours > 24 ||
      !Number.isInteger(availableMinutePart) || availableMinutePart < 0 || availableMinutePart > 59 || availableMinutes <= 0) {
      notify("Enter valid available hours and minutes, with a total of at least one minute.");
      return;
    }
    const learningActivities = getUnscheduledLearningLogs(items, date)
      .map((item) => ({
        id: item.id,
        type: "learning" as const,
        title: item.title,
        subject: item.subject,
        duration: item.duration,
        sourceTopicId: item.topicId,
      }));
    const activities = [
      ...learningActivities,
      ...additionalTasks.filter((task) => task.date === date).map((task) => ({
        id: task.id,
        date: task.date,
        type: "study" as const,
        title: task.title,
        duration: task.duration,
        preferredStartTime: task.preferredStartTime,
      })),
    ];
    if (!activities.length) {
      notify("Add learning logs for this date or enter an additional task first.");
      return;
    }
    const { sessions, unplanned } = createSequentialStudyPlan({
      activities,
      existingSessions: items,
      date,
      startTime,
      availableMinutes,
    });
    if (!sessions.length) {
      notify("No activity fits the available window without overlapping another session.");
      return;
    }
    setGenerating(true);
    try {
      const savedAdditionalTaskIds: string[] = [];
      for (const session of sessions) {
        if (session.type === "learning") {
          if (!await updateItem(session.activityId, { startTime: session.startTime })) {
            throw new Error("Could not save the timetable start time for a learning log.");
          }
        } else {
          const { activityId: _activityId, ...task } = session;
          await addItem(task);
          savedAdditionalTaskIds.push(session.activityId);
        }
      }
      setAdditionalTasks((current) => current.filter((task) => !savedAdditionalTaskIds.includes(task.id)));
      notify(
        unplanned.length
          ? `${sessions.length} activities scheduled. ${unplanned.length} did not fit in the available time.`
          : `${sessions.length} activities scheduled.`,
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not generate the timetable.");
    } finally {
      setGenerating(false);
    }
  }

  async function saveExam(event: React.FormEvent) {
    event.preventDefault();
    if (!examTitle.trim()) {
      notify("Enter an exam name.");
      return;
    }
    const examSubjects = subjects
      .map((entry) => examSubjectDrafts[entry.title])
      .filter((entry): entry is ExamSubjectDraft => Boolean(entry?.topicIds.length));
    if (!examSubjects.length) {
      notify("Choose syllabus topics for at least one subject.");
      return;
    }
    if (examSubjects.some((entry) => !isValidDate(entry.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time))) {
      notify("Choose a valid exam date and time for each subject with selected topics.");
      return;
    }
    const topicIds = [...new Set(examSubjects.flatMap((entry) => entry.topicIds))];
    const preparedTopicIds = [...new Set(examSubjects.flatMap((entry) => entry.preparedTopicIds))];
    const firstExamDate = [...examSubjects].sort((a, b) => a.date.localeCompare(b.date))[0].date;
    const exam = {
      title: examTitle.trim(),
      subject: examSubjects.map((entry) => entry.subject).join(", "),
      date: firstExamDate,
      topicIds,
      preparedTopicIds,
      subjects: examSubjects.map((entry) => ({ ...entry })),
    };
    try {
      if (!user) throw new Error("Sign in or continue offline first.");
      let savedExamId: string;
      if (user.uid === "local-device") {
        savedExamId = crypto.randomUUID();
        setExams((current) => [{ ...exam, id: savedExamId }, ...current]);
      } else {
        if (!db) throw new Error("Cloud storage is not configured.");
        const savedExam = await addDoc(collection(db, "users", user.uid, "exams"), exam);
        savedExamId = savedExam.id;
      }
      // Store one timed reminder record for each exam subject. The server scheduler
      // already processes timed study items, so these also work while the app is closed.
      for (const entry of examSubjects) {
        await addItem({
          type: "study",
          title: exam.title.trim(),
          subject: entry.subject,
          date: entry.date,
          startTime: entry.time,
          examId: savedExamId,
          notes: "Exam reminder",
          done: false,
          createdAt: Date.now(),
        });
      }
      setExamTitle("");
      setExamSubjectDrafts({});
      notify("Examination saved.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save examination.");
    }
  }

  async function editExam(exam: Exam) {
    const title = window.prompt("Examination name", exam.title);
    if (title === null || !title.trim()) return;
    try {
      const patch = { title: title.trim() };
      if (user?.uid === "local-device") {
        setExams((current) => current.map((entry) => (entry.id === exam.id ? { ...entry, ...patch } : entry)));
      } else {
        if (!user || !db) throw new Error("Cloud storage is not configured.");
        await updateDoc(doc(db, "users", user.uid, "exams", exam.id), patch);
      }
      notify("Examination updated.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update examination.");
    }
  }

  async function deleteExam(exam: Exam) {
    if (!user || !window.confirm(`Delete “${exam.title}” and all revisions scheduled for it?`)) return;
    try {
      // Remove every revision linked to this exam, including completed revisions,
      // so no orphaned revision records remain after the exam is deleted.
      const linkedRevisions = items.filter(
        (item) => (item.type === "revision" || item.notes === "Exam reminder") && item.examId === exam.id,
      );

      if (user.uid === "local-device") {
        setItems((current) => current.filter(
          (item) => !((item.type === "revision" || item.notes === "Exam reminder") && item.examId === exam.id),
        ));
        setExams((current) => current.filter((entry) => entry.id !== exam.id));
      } else {
        const firestore = db;
        if (!firestore) throw new Error("Cloud storage is not configured.");
        await Promise.all(linkedRevisions.map((item) =>
          deleteDoc(doc(firestore, "users", user.uid, "items", item.id)),
        ));
        await deleteDoc(doc(firestore, "users", user.uid, "exams", exam.id));
      }

      setRevisionSelections((current) => {
        const next = { ...current };
        delete next[exam.id];
        return next;
      });
      setRevisionDates((current) => {
        const next = { ...current };
        delete next[exam.id];
        return next;
      });
      if (revisionPicker?.examId === exam.id) setRevisionPicker(null);
      notify(`Examination deleted along with ${linkedRevisions.length} linked revision(s).`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not delete examination and its revisions.");
    }
  }

  async function updateExamSubject(exam: Exam, subjectName: string, patch: Partial<ExamSubject>) {
    if (!user) return;
    const currentExam = exams.find((entry) => entry.id === exam.id) || exam;
    const examSubjects = getExamSubjects(currentExam).map((entry) => entry.subject === subjectName ? { ...entry, ...patch } : entry);
    const topicIds = [...new Set(examSubjects.flatMap((entry) => entry.topicIds))];
    const preparedTopicIds = [...new Set(examSubjects.flatMap((entry) => entry.preparedTopicIds))];
    const dates = examSubjects.map((entry) => entry.date).filter(isValidDate).sort();
    const data = {
      subjects: examSubjects,
      subject: examSubjects.map((entry) => entry.subject).join(", "),
      date: dates[0] || currentExam.date,
      topicIds,
      preparedTopicIds,
    };
    try {
      setExams((current) => current.map((entry) => entry.id === exam.id ? { ...entry, ...data } : entry));
      const reminderItems = items.filter((item) => item.notes === "Exam reminder" && item.examId === exam.id);
      for (const subjectEntry of examSubjects) {
        const existingReminder = reminderItems.find((item) => item.subject === subjectEntry.subject);
        if (existingReminder) {
          await updateItem(existingReminder.id, { title: currentExam.title, date: subjectEntry.date, startTime: subjectEntry.time });
        } else {
          await addItem({ type: "study", title: currentExam.title, subject: subjectEntry.subject, date: subjectEntry.date, startTime: subjectEntry.time, examId: exam.id, notes: "Exam reminder", done: false, createdAt: Date.now() });
        }
      }
      if (user.uid !== "local-device") {
        if (!db) throw new Error("Cloud storage is not configured.");
        await updateDoc(doc(db, "users", user.uid, "exams", exam.id), data);
      }
    } catch (error) {
      setExams((current) => current.map((entry) => entry.id === exam.id ? currentExam : entry));
      notify(error instanceof Error ? error.message : "Could not update subject exam details.");
    }
  }

  async function setExamPrepared(exam: Exam, subjectName: string, topicId: string, prepared: boolean) {
    const currentExam = exams.find((entry) => entry.id === exam.id) || exam;
    const subject = getExamSubjects(currentExam).find((entry) => entry.subject === subjectName);
    if (!subject) return;
    const preparedTopicIds = new Set(subject.preparedTopicIds);
    if (prepared) preparedTopicIds.add(topicId);
    else preparedTopicIds.delete(topicId);
    await updateExamSubject(exam, subjectName, { preparedTopicIds: [...preparedTopicIds] });
  }

  async function saveProfile() {
    const name = profileName.trim();
    if (!name) { notify("Enter your name first."); return; }
    try {
      if (offline || user?.uid === "local-device") {
        localStorage.setItem("studyflow-profile-name", name);
      } else {
        if (!auth?.currentUser || !db) throw new Error("Your profile could not be saved right now.");
        await updateProfile(auth.currentUser, { displayName: name });
        await setDoc(doc(db, "users", auth.currentUser.uid, "profiles", "main"), {
          name, email: auth.currentUser.email || "", updatedAt: Date.now(),
        }, { merge: true });
        setCloudUser({ ...auth.currentUser });
      }
      notify("Profile updated.");
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save your profile."); }
  }

  async function signOutApp() {
    if (offline) {
      setOffline(false);
      return;
    }
    try {
      if (!auth) throw new Error("Authentication is not configured.");
      await signOut(auth);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function extractSyllabus(draftId: string, file?: File) {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf && !file.type.startsWith("image/")) {
      notify("Choose a PDF or image file.");
      return;
    }
    updateSubjectDraft(draftId, { busy: true });
    let worker: { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> } | undefined;
    try {
      const pages: string[] = [];
      if (isPdf) {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent();
          const rows = new Map<number, string[]>();
          for (const entry of content.items) {
            if (!("str" in entry) || !entry.str.trim()) continue;
            const y = Math.round(entry.transform[5]);
            rows.set(y, [...(rows.get(y) || []), entry.str.trim()]);
          }
          let text = [...rows.entries()]
            .sort(([left], [right]) => right - left)
            .map(([, row]) => row.join(" "))
            .join("\n")
            .trim();
          if (text.length < 25) {
            if (!worker) {
              const { createWorker } = await import("tesseract.js");
              worker = await createWorker("eng");
            }
            const viewport = page.getViewport({ scale: 1.6 });
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Could not prepare a page for OCR.");
            await page.render({ canvasContext: context, viewport }).promise;
            text = (await worker.recognize(canvas)).data.text;
          }
          pages.push(text);
        }
      } else {
        const { createWorker } = await import("tesseract.js");
        worker = await createWorker("eng");
        const image = await createImageBitmap(file);
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext("2d");
        try {
          if (!context) throw new Error("Could not prepare the image for OCR.");
          context.drawImage(image, 0, 0);
        } finally {
          image.close();
        }
        pages.push((await worker.recognize(canvas)).data.text);
      }
      const preview = pages.join("\n").split("\n").map((line) => line.trim()).filter(Boolean).join("\n");
      updateSubjectDraft(draftId, { preview });
      setReviewingDraftId(draftId);
      notify("Extraction is ready. Review and correct it before importing.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not extract this syllabus.");
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch (error) {
          notify(error instanceof Error ? error.message : "Could not stop the PDF OCR worker.");
        }
      }
      updateSubjectDraft(draftId, { busy: false });
    }
  }

  async function requestReminders() {
    notify("Checking notification setup…");
    if (typeof Notification === "undefined") {
      notify("Notifications are not supported in this browser.");
      return;
    }
    if (!user || user.uid === "local-device" || !db) {
      notify("Sign in with your cloud account to enable notifications across devices.");
      return;
    }
    try {
      if (Notification.permission === "denied") {
        notify("Notifications are blocked for StudyFlow. In Chrome, open Settings → Privacy and security → Site settings → Notifications, allow studyflow-app-three.vercel.app, then reopen the installed app and tap Enable reminders.");
        return;
      }
      const permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
      if (permission !== "granted") {
        notify("Allow notifications in the permission prompt to enable reminders. If no prompt appears, check Chrome site settings for StudyFlow.");
        return;
      }
      if (!(await isSupported())) {
        notify("Push notifications are not supported by this browser.");
        return;
      }
      notify("Registering this browser for push notifications…");
      const serviceWorkerRegistration = await navigator.serviceWorker.register(
        "/firebase-cloud-messaging-push-scope/firebase-messaging-sw.js",
        { scope: "/firebase-cloud-messaging-push-scope/" },
      );
      notify("Requesting a secure Firebase device token…");
      const messaging = getMessaging();
      const token = await getToken(messaging, {
        vapidKey: "BBcu8DNblm_8eVvuYm29O9FV1_m7_upJ97aBeMzrunNFvD9WK973_cHF9slejVVFsaNBZ9FnNskJFRH0aTpJh80",
        serviceWorkerRegistration,
      });
      if (!token) {
        notify("Could not register this device for push notifications.");
        return;
      }
      notify("Saving this device to your StudyFlow account…");
      await setDoc(
        doc(db, "users", user.uid, "pushTokens", encodeURIComponent(token)),
        { token, updatedAt: Date.now(), userAgent: navigator.userAgent, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' },
        { merge: true },
      );
      notify("Device registered successfully. Next, test a scheduled reminder with StudyFlow closed.");
    } catch (error) {
      console.error("Push notification setup failed", error);
      notify(error instanceof Error ? error.message : "Could not enable push notifications.");
    }
  }

  if ((auth && !authReady) || (user && loadedOwner !== user.uid)) {
    return <div className="auth-shell"><div className="auth-card"><img className="brand-mark" src="/studyflow-brand.webp" alt="StudyFlow logo" /><h1>Loading your private study space…</h1></div></div>;
  }

  async function sendResetEmail() {
    setAuthError("");
    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setAuthError("Enter your account email address first.");
      return;
    }
    if (!auth) {
      setAuthError("Password reset is unavailable until cloud authentication is configured.");
      return;
    }
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      notify("Password reset email sent. Check your inbox and spam folder.");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not send the password reset email.");
    } finally {
      setResetBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <img className="brand-mark" src="/studyflow-brand.webp" alt="StudyFlow logo" />
          <p className="eyebrow">YOUR PERSONAL STUDY SPACE</p>
          <h1>StudyFlow</h1>
          <p className="muted">Make every study session count.</p>
          <form onSubmit={authenticate}>
            {authMode === "signup" && <label>Your name<input type="text" value={signupName} onChange={(event) => setSignupName(event.target.value)} placeholder="Enter your name" autoComplete="name" maxLength={60} required /></label>}
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label className="password-field">Password<div className="password-input-wrap"><input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required autoComplete={authMode === "login" ? "current-password" : "new-password"} /><button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
            <button className="primary full" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          {authError && <p className="error">{authError}</p>}
          <div className="auth-switch">
            {authMode === "login" ? "New to StudyFlow?" : "Already have an account?"}
            <button onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>{authMode === "login" ? "Create account" : "Sign in"}</button>
          </div>
          {auth && <button className="text-button" type="button" disabled={resetBusy} onClick={() => void sendResetEmail()}>{resetBusy ? "Sending reset email…" : "Forgot password?"}</button>}
          {!configured && <div className="setup-note">Cloud accounts require the publisher’s shared Firebase configuration.</div>}
        </div>
        {toast && <div className="toast" role="status">{toast}</div>}
      </div>
    );
  }

  const subjectsWithTopics = subjects.filter((entry) => topics.some((topic) => topic.subject === entry.title));
  const todaysStudyMinutes = items
    .filter((item) => ["study", "learning", "revision"].includes(item.type) && item.done && item.date === today())
    .reduce((sum, item) => sum + (Number(item.duration) || 0), 0);
  const reviewingDraft = subjectDrafts.find((draft) => draft.id === reviewingDraftId);
  const syllabusReview = parseSyllabusText(reviewingDraft?.preview || "");
  const examPickerTopics = examPickerSubject
    ? topics.filter((topic) => topic.subject === examPickerSubject)
    : [];
  const examPickerDraft = examPickerSubject ? getExamDraft(examPickerSubject) : null;

  return (
    <div className="app-shell">
      <aside className={mobileOpen ? "sidebar open" : "sidebar"}>
        <div className="brand"><img className="brand-mark small" src="/studyflow-brand.webp" alt="StudyFlow logo" /><span>StudyFlow</span><button className="icon-button close-mobile" onClick={() => setMobileOpen(false)}><X size={18} /></button></div>
        <div className="profile"><div className="avatar">{(profileName || (user.email || "S"))[0].toUpperCase()}</div><div><b>{profileName || user.email?.split("@")[0]}</b><small>{offline ? "Offline workspace" : "My study space"}</small></div></div>
        <nav>{sections.map(([name, Icon]) => <button key={name} className={page === name ? "nav-item active" : "nav-item"} onClick={() => { setPage(name); setMobileOpen(false); }}><Icon size={18} />{name}</button>)}</nav>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => void signOutApp()}><LogOut size={18} />Sign out</button>
          <small>StudyFlow · Stay consistent</small>
        </div>
      </aside>
      <main className="main">
        <header className="topbar"><button className="icon-button menu-button" onClick={() => setMobileOpen(true)}><Menu /></button><div><span className="eyebrow">STUDY SPACE</span><h2>{page}</h2></div><div className="top-date">{new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</div></header>
        <div className="content">
          {page === "Overview" && <>
            <section className="welcome"><div><p className="eyebrow light">A LITTLE PROGRESS EVERY DAY</p><h1>Hi{profileName.trim() ? `, ${profileName.trim().split(/\s+/)[0]}` : ""}!</h1><p>Your next step is the one that matters.</p></div><div className="welcome-icon"><GraduationCap size={54} /></div></section>
            <div className="stats">
              <Stat icon={CheckCircle2} label="Tasks completed today" value={`${todaysCompletedTasks}/${todaysTimetableItems.length}`} />
              <Stat icon={Clock3} label="Tasks pending" value={pendingTasksCount} />
              <Stat icon={CalendarDays} label="Today's activities" value={todaysTimetableItems.length} />
              <Stat icon={Target} label="Upcoming exams" value={upcomingExams.length} />
            </div>
            <div className="grid-two">
              <Panel title="Today's focus" action={() => setPage("Timetable")} actionText="Open timetable">
                {todaysFocusSubjects.map((subject) => <div className="exam-subject-saved-head" key={subject}><b>{subject}</b><span>Subject</span></div>)}
                {todaysAdditionalTasks.map((item) => <div className="exam-subject-saved-head" key={item.id}><b>{item.title}</b><span>Additional task</span></div>)}
                {!todaysFocusSubjects.length && !todaysAdditionalTasks.length && <Empty text="No timetable activities have been generated for today." />}
              </Panel>
              <Panel title="Upcoming examinations" action={() => setPage("Exams")} actionText="Manage">
                {upcomingExams.slice(0, 4).map((exam) => <ExamSummary key={exam.id} exam={exam} topicMap={topicMap} />)}
                {!upcomingExams.length && <Empty text="Add your next exam date here." />}
              </Panel>
            </div>
            <div className="grid-two">
              <Panel title="Upcoming revisions" action={() => setPage("Revisions")} actionText="View history">
                {upcomingRevisionGroups.map((group) => <div className="exam-subject-saved" key={group.key}>
                  <div className="exam-subject-saved-head"><b>{group.examTitle}</b><span>{group.date}</span></div>
                  <p className="small-text">{group.subjects.length ? group.subjects.join(" · ") : "No subject specified"}</p>
                </div>)}
                {!upcomingRevisionGroups.length && <Empty text="No revisions are scheduled." />}
              </Panel>
              <Panel title="Recent learning" action={() => setPage("Learning log")} actionText="View history">
                {recentLearning.map((item) => <Task key={item.id} item={item} onToggle={() => void updateItem(item.id, { done: !item.done })} onDelete={() => void deleteItem(item)} />)}
                {!recentLearning.length && <Empty text="Save a learning log to start your history." />}
              </Panel>
            </div>
            <Panel title="Syllabus progress">
              {subjectsWithTopics.map((entry) => {
                const subjectTopics = topics.filter((topic) => topic.subject === entry.title);
                const done = subjectTopics.filter((topic) => topic.done).length;
                return <ProgressRow key={entry.id} label={`${entry.title}${entry.semester ? ` · ${entry.semester}` : ""}`} done={done} total={subjectTopics.length} />;
              })}
              {!subjectsWithTopics.length && <Empty text="Add subjects and topics to see progress." />}
            </Panel>
            <div className="stats"><Stat icon={Clock3} label="Study minutes today" value={todaysStudyMinutes} /><Stat icon={Repeat2} label="Revisions completed" value={items.filter((item) => item.type === "revision" && item.done).length} /></div>
          </>}

          {page === "Subjects" && <>
            <Panel title="Semester setup">
              <p className="small-text">Set the total number of semesters first, then choose which semester you are organizing.</p>
              <div className="form-grid">
                <Field label="Total number of semesters"><input type="number" min="1" max="20" step="1" value={semesterCount} onChange={(event) => setSemesterCount(Number(event.target.value))} /></Field>
                <button className="primary align-end" onClick={() => void saveSemesterSetup()}>Save semester setup</button>
                <Field label="Current semester"><select value={currentSemester} disabled={!semesterSetupSaved} onChange={(event) => void selectCurrentSemester(Number(event.target.value))}><option value="">Choose semester</option>{Array.from({ length: Math.min(Math.max(semesterCount, 0), 20) }, (_, index) => index + 1).map((number) => <option key={number} value={number}>Semester {number}</option>)}</select></Field>
                {!semesterSetupSaved && <p className="small-text">Save the semester count to continue adding subjects.</p>}
              </div>
            </Panel>
            <Panel title={`Subjects and units · ${semesterLabel}`}>
              {semesterSubjects.map((entry) => {
                const subjectTopics = topics.filter((topic) => topic.subject === entry.title);
                const units = [...new Set(subjectTopics.map((topic) => topic.unit?.trim()).filter(Boolean))] as string[];
                return <section className="subject-block" key={entry.id}>
                  <div className="subject-heading"><div><b>{entry.title}</b><small>{entry.semester} · {subjectTopics.filter((topic) => topic.done).length}/{subjectTopics.length} topics complete</small></div><button className="text-button" onClick={() => void renameSubject(entry)}>Edit</button><button className="icon-button" aria-label={`Delete ${entry.title}`} onClick={() => void deleteSubject(entry)}><Trash2 size={16} /></button></div>
                  <ProgressRow label="Subject completion" done={subjectTopics.filter((topic) => topic.done).length} total={subjectTopics.length} />
                  <div className="exam-portion-row"><span className="small-text">{units.length} unit(s) · {subjectTopics.length} topic(s)</span><button className="text-button" onClick={() => { setSubjectSyllabusUnit(null); setSubjectTopicsPicker(entry.id); }}>View syllabus</button></div>
                  {!subjectTopics.length && <Empty text="No topics in this subject yet." />}
                </section>;
              })}
              {!semesterSubjects.length && <Empty text={`No subjects in ${semesterLabel}. Add a subject to organize its syllabus.`} />}
              <div className="subject-drafts">
                {subjectDrafts.map((draft) => <div className="subject-draft" key={draft.id}>
                  <input aria-label="Subject name" value={draft.name} onChange={(event) => updateSubjectDraft(draft.id, { name: event.target.value })} placeholder="Enter subject name" disabled={!semesterSetupSaved || draft.busy} />
                  <label className="upload-syllabus">
                    <Plus size={15} />{draft.busy ? "Extracting…" : "Upload PDF/image"}
                    <input type="file" accept="application/pdf,.pdf,image/*" disabled={!semesterSetupSaved || draft.busy} onChange={(event) => { void extractSyllabus(draft.id, event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
                  </label>
                  <button className="primary" disabled={!semesterSetupSaved || !draft.name.trim() || draft.busy} onClick={() => void saveSubjectDraft(draft, false)}>Add subject</button>
                  <button className="icon-button" aria-label="Remove subject form" onClick={() => setSubjectDrafts((current) => current.filter((entry) => entry.id !== draft.id))}>×</button>
                </div>)}
                <button className="primary" disabled={!semesterSetupSaved} onClick={addSubjectDraft}><Plus size={17} />Add subject</button>
              </div>
            </Panel>
          </>}

          {page === "Learning log" && <>
            <Panel title="Record a learning log"><div className="form-grid"><Field label="1. Choose a subject"><select value={learningSubject} onChange={(event) => { setLearningSubject(event.target.value); setLearningTopicId(""); }}><option value="">Select a subject</option>{subjects.map((entry) => <option key={entry.id} value={entry.title}>{entry.title}</option>)}</select></Field><Field label="2. Choose a syllabus topic"><div className="learning-topic-picker" style={{ position: "relative", width: "100%" }}><button type="button" className="select-like learning-topic-trigger" style={{ width: "100%", minHeight: 48, display: "flex", alignItems: "center", justifyContent: "space-between", textAlign: "left" }} disabled={!learningSubject} aria-expanded={learningTopicPickerOpen} onClick={() => { setLearningTopicPickerOpen((open) => !open); setLearningTopicUnit(null); }}>{learningTopicId ? (() => { const chosen = topics.find((topic) => topic.id === learningTopicId); return chosen ? `${chosen.unit ? chosen.unit + " · " : ""}${chosen.title}` : "Select a topic"; })() : learningSubject ? "Select a topic" : "Choose a subject first"}<span>⌄</span></button>{learningTopicPickerOpen && learningSubject && (() => { const subjectTopics = topics.filter((topic) => topic.subject === learningSubject); const units = [...new Set(subjectTopics.map((topic) => topic.unit?.trim()).filter(Boolean))] as string[]; const unitTopics = learningTopicUnit === "Other topics" ? subjectTopics.filter((topic) => !topic.unit?.trim()) : subjectTopics.filter((topic) => topic.unit?.trim() === learningTopicUnit); const rowStyle: React.CSSProperties = { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 14px", border: 0, borderBottom: "1px solid var(--border, #26364a)", background: "transparent", color: "inherit", textAlign: "left", cursor: "pointer" }; return <div className="learning-topic-menu" style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 30, maxHeight: 300, overflowY: "auto", padding: 6, border: "1px solid #34445b", borderRadius: 12, background: "#101c2d", boxShadow: "0 14px 32px rgba(0,0,0,.35)" }}>{learningTopicUnit === null ? <>{units.map((unit) => <button type="button" className="learning-topic-unit" style={rowStyle} key={unit} onClick={() => setLearningTopicUnit(unit)}><span>{unit}</span><b>›</b></button>)}{subjectTopics.some((topic) => !topic.unit?.trim()) && <button type="button" className="learning-topic-unit" style={rowStyle} onClick={() => setLearningTopicUnit("Other topics")}><span>Other topics</span><b>›</b></button>}{!subjectTopics.length && <p className="small-text">No syllabus topics found for this subject.</p>}</> : <><button type="button" className="text-button learning-topic-back" style={{ ...rowStyle, justifyContent: "flex-start" }} onClick={() => setLearningTopicUnit(null)}>‹ Back to units</button>{unitTopics.map((topic) => <button type="button" className={learningTopicId === topic.id ? "learning-topic-option selected" : "learning-topic-option"} style={rowStyle} key={topic.id} onClick={() => { setLearningTopicId(topic.id); setLearningTopicPickerOpen(false); setLearningTopicUnit(null); }}>{topic.title}{learningTopicId === topic.id && <b>✓</b>}</button>)}{!unitTopics.length && <p className="small-text">No topics in this unit.</p>}</>}</div>; })()}</div></Field><Field label="Date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field><Field label="Learning time (minutes)"><input type="number" min="5" value={learningDuration} onChange={(event) => setLearningDuration(Number(event.target.value))} /></Field><Field label="Additional details" wide><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What did you learn? Add key points or questions to revisit…" /></Field><button className="primary align-end" onClick={() => void saveLearningLog()}>Save learning log</button></div></Panel>
            <Panel title={`Learning history · ${new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`}>
              {items.filter((item) => item.type === "learning" && item.date === date && item.done === true).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map((item) => <div className="task-row done" key={item.id}><span className="check" aria-label="Completed"><CheckCircle2 size={20} /></span><div className="task-main"><b>{item.title}</b><small>{[item.subject, item.date, item.duration ? `${item.duration} min` : ""].filter(Boolean).join(" · ")} · Completed from timetable</small>{item.notes && <p>{item.notes}</p>}</div><button className="icon-button" aria-label={`Delete ${item.title}`} onClick={() => void deleteItem(item)}><Trash2 size={16} /></button></div>)}
              {!items.some((item) => item.type === "learning" && item.date === date && item.done === true) && <Empty text={`No completed learning logs on ${new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}. Complete a scheduled session in the timetable to see it here.`} />}
            </Panel>
          </>}

          {page === "Timetable" && <>
            <Panel title="Build your timetable"><div className="form-grid"><Field label="Timetable date"><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field><Field label="Timetable starts at"><input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></Field><Field label="Available hours"><input type="number" min="0" max="24" step="1" value={availableHours} onChange={(event) => setAvailableHours(Number(event.target.value))} /></Field><Field label="Additional minutes"><input type="number" min="0" max="59" step="1" value={availableMinutePart} onChange={(event) => setAvailableMinutePart(Number(event.target.value))} /></Field></div><p className="small-text">Unscheduled learning logs for this date are scheduled first. Add any non-syllabus tasks below; the planner places activities in order, allows five-minute breaks, and avoids existing sessions.</p><div className="form-grid additional-task-form"><Field label="Additional task (not from your syllabus)"><input value={additionalTaskTitle} onChange={(event) => setAdditionalTaskTitle(event.target.value)} placeholder="e.g. Exercise, dinner, or project work" /></Field><Field label="Task duration (minutes)"><input type="number" min="5" value={additionalTaskDuration} onChange={(event) => setAdditionalTaskDuration(Number(event.target.value))} /></Field><Field label="Preferred task start"><input type="time" value={additionalTaskStartTime} onChange={(event) => setAdditionalTaskStartTime(event.target.value)} /></Field><button className="primary align-end" onClick={addAdditionalTask}><Plus size={17} />Add task</button></div>{(() => {const unscheduledLogs = items.filter((item) => item.type === "learning" && item.date === date && !item.startTime && !item.done); const dayTasks = additionalTasks.filter((task) => task.date === date); const otherDayTasks = additionalTasks.length - dayTasks.length; return <div className="timetable-queue"><h4>To schedule</h4>{unscheduledLogs.map((item) => <div className="queue-row" key={item.id}><span><b>{item.title}</b><small>{item.subject} · {item.duration || 45} min</small></span><span className="queue-type">Learning log</span></div>)}{dayTasks.map((task) => <div className="queue-row" key={task.id}><span><b>{task.title}</b><small>{task.date} · {task.duration} min · preferred start {task.preferredStartTime}</small></span><button className="text-button" onClick={() => setAdditionalTasks((current) => current.filter((entry) => entry.id !== task.id))}>Remove</button></div>)}{otherDayTasks > 0 && <p className="small-text">{otherDayTasks} additional task(s) saved for other dates will not be included.</p>}{!unscheduledLogs.length && !dayTasks.length && <p className="small-text">No activities yet. Add a learning log or an additional task to get started.</p>}</div>;})()}<button className="primary generate-button" disabled={generating} onClick={() => void generatePlan()}>{generating ? "Generating timetable…" : "Generate timetable"}</button></Panel>
            <Panel title={`Schedule · ${date}`}><div className="schedule-checklist">{scheduled.map((item) => <div className={item.done ? "schedule-row done" : "schedule-row"} key={item.id}><span className="time-pill">{item.startTime}</span><label className="schedule-complete-control"><input type="checkbox" checked={item.done === true} onChange={(event) => void updateItem(item.id, { done: event.target.checked })} /><span className="task-main"><b>{item.title}</b><small>{[item.subject, item.duration ? `${item.duration} min` : "", item.type === "learning" ? "Learning log" : "Additional task", item.done ? "Completed" : "Pending"].filter(Boolean).join(" · ")}</small></span></label></div>)}</div>{!scheduled.length && <Empty text="Generate a timetable to display this date's learning logs and additional tasks here." />}</Panel>
          </>}

          {page === "Revisions" && <>
            <Panel title="Plan revisions from your examinations">
              <p className="small-text">Each examination appears with its subjects and exam dates. Choose a revision date, then select the subjects and only the topics you included for that examination.</p>
              {allExams.map((exam) => {
                const examSubjects = getExamSubjects(exam);
                const selected = revisionSelections[exam.id] || {};
                const totalSelected = Object.values(selected).reduce((sum, ids) => sum + ids.length, 0);
                return <section className="exam-card" key={exam.id}>
                  <div className="exam-row">
                    <div className="date-box"><b>{new Date(`${exam.date}T00:00:00`).getDate()}</b><small>{new Date(`${exam.date}T00:00:00`).toLocaleDateString(undefined, { month: "short" })}</small></div>
                    <div className="exam-details"><b>{exam.title}</b><small>{examSubjects.length} subject(s) · Exam schedule</small></div>
                  </div>
                  <div className="form-grid">
                    <Field label="Revision date"><input type="date" min={today()} value={revisionDates[exam.id] || today()} onChange={(event) => setRevisionDates((current) => ({ ...current, [exam.id]: event.target.value }))} /></Field><Field label="Revision reminder time"><input type="time" value={revisionTimes[exam.id] || "18:00"} onChange={(event) => setRevisionTimes((current) => ({ ...current, [exam.id]: event.target.value }))} /></Field>
                  </div>
                  {examSubjects.map((entry) => {
                    const examTopics = entry.topicIds.map((id) => topicMap.get(id)).filter((topic): topic is StudyItem => Boolean(topic));
                    const chosen = new Set(selected[entry.subject] || []);
                    return <section className="exam-subject-saved" key={entry.subject}>
                      <div className="exam-subject-saved-head"><b>{entry.subject}</b><span>Exam date: {entry.date || exam.date}</span></div>
                      <div className="exam-portion-row"><span className="small-text">{chosen.size} of {examTopics.length} topic(s) selected</span><button className="text-button" disabled={!examTopics.length} onClick={() => setRevisionPicker({ examId: exam.id, subject: entry.subject })}>Choose topics</button></div>
                    </section>;
                  })}
                  <div className="exam-portion-row"><span className="small-text">{totalSelected} topic(s) selected</span><button className="primary" disabled={!totalSelected} onClick={() => void scheduleExamRevisions(exam)}>Schedule selected revisions</button></div>
                </section>;
              })}
              {!allExams.length && <Empty text="Add an examination in the Exams tab first. It will appear here with its selected syllabus topics." />}
            </Panel>
            <Panel title="Revision progress by date">
              {(() => {
                const revisionItems = items.filter((item) => item.type === "revision").sort((a, b) => (a.date || "").localeCompare(b.date || ""));
                const groups = new Map<string, StudyItem[]>();
                revisionItems.forEach((item) => {
                  const key = `${item.date || ""}::${item.examId || item.examTitle || "General"}`;
                  groups.set(key, [...(groups.get(key) || []), item]);
                });
                return [...groups.entries()].map(([key, group]) => {
                  const [revisionDate] = key.split("::");
                  const allDone = group.length > 0 && group.every((item) => item.done);
                  const subjectsInGroup = [...new Set(group.map((item) => item.subject || "Other"))];
                  return <section className="exam-card" key={key}>
                    <div className="exam-subject-saved-head"><b>{revisionDate}</b><span>{group[0].examTitle || "Revision"} · {group.filter((item) => item.done).length}/{group.length} completed</span></div>
                    <div className="exam-portion-row"><label><input type="checkbox" checked={allDone} onChange={(event) => void Promise.all(group.map((item) => updateItem(item.id, { done: event.target.checked })))} />Mark this whole date completed</label></div>
                    {subjectsInGroup.map((subject) => {
                      const subjectItems = group.filter((item) => (item.subject || "Other") === subject);
                      const subjectDone = subjectItems.every((item) => item.done);
                      return <section className="exam-subject-saved" key={subject}>
                        <div className="exam-portion-row"><label><input type="checkbox" checked={subjectDone} onChange={(event) => void Promise.all(subjectItems.map((item) => updateItem(item.id, { done: event.target.checked })))} /><b>{subject}</b></label><span className="small-text">{subjectItems.filter((item) => item.done).length}/{subjectItems.length} topics</span></div>
                        <div className="exam-portion-row"><span className="small-text">{subjectItems.length} topic(s)</span><button className="text-button" onClick={() => { setRevisionProgressSubject(subject); setRevisionProgressUnit(null); setRevisionProgressOpen(key); }}>View syllabus</button></div>
                      </section>;
                    })}
                  </section>;
                });
              })()}
              {!items.some((item) => item.type === "revision") && <Empty text="Your scheduled revision dates and completed topics will appear here." />}
            </Panel>
            {revisionProgressOpen && (() => {
              const revisionItems = items.filter((item) => item.type === "revision").sort((a, b) => (a.date || "").localeCompare(b.date || ""));
              const groups = new Map<string, StudyItem[]>();
              revisionItems.forEach((item) => {
                const groupKey = `${item.date || ""}::${item.examId || item.examTitle || "General"}`;
                groups.set(groupKey, [...(groups.get(groupKey) || []), item]);
              });
              const group = groups.get(revisionProgressOpen) || [];
              const bySubject = [...new Set(group.map((item) => item.subject || "Other"))];
              return <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRevisionProgressOpen(null); }}>
                <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="revision-progress-title">
                  <div className="panel-head"><div><h3 id="revision-progress-title">{group[0]?.date || ""} · {group[0]?.examTitle || "Revision topics"}</h3>{revisionProgressSubject && <small className="small-text">{revisionProgressSubject}</small>}</div><button className="icon-button" aria-label="Close revision topics" onClick={() => { setRevisionProgressOpen(null); setRevisionProgressSubject(null); setRevisionProgressUnit(null); }}>×</button></div>
                  {revisionProgressSubject === null ? bySubject.map((subject) => {
                    const subjectItems = group.filter((item) => (item.subject || "Other") === subject);
                    return <button type="button" className="pending-tree-toggle" key={subject} onClick={() => { setRevisionProgressSubject(subject); setRevisionProgressUnit(null); }}><b>{subject}</b><span className="small-text">{subjectItems.length} topic(s)</span><span>›</span></button>;
                  }) : revisionProgressUnit === null ? (() => {
                    const subjectItems = group.filter((item) => (item.subject || "Other") === revisionProgressSubject);
                    const units = [...new Set(subjectItems.map((item) => item.unit?.trim() || "Other topics"))];
                    return <><button type="button" className="text-button" onClick={() => setRevisionProgressSubject(null)}>‹ Back to subjects</button>{units.map((unit) => <button type="button" className="pending-tree-toggle" key={unit} onClick={() => setRevisionProgressUnit(unit)}><b>{unit}</b><span className="small-text">{subjectItems.filter((item) => (item.unit?.trim() || "Other topics") === unit).length} topic(s)</span><span>›</span></button>)}</>;
                  })() : (() => {
                    const selected = group.filter((item) => (item.subject || "Other") === revisionProgressSubject && (item.unit?.trim() || "Other topics") === revisionProgressUnit);
                    return <><button type="button" className="text-button" onClick={() => setRevisionProgressUnit(null)}>‹ Back to units</button>{selected.map((item) => <div className={item.done ? "task-row done" : "task-row"} key={item.id}><button className="check" aria-label={item.done ? "Mark topic incomplete" : "Mark topic complete"} onClick={() => void updateItem(item.id, { done: !item.done })}>{item.done ? <CheckCircle2 size={20} /> : <span />}</button><div className="task-main"><b>{item.title}</b><small>{item.examTitle || "Revision"} · Exam: {item.examDate || "—"}</small></div><button className="icon-button" aria-label={`Delete ${item.title} revision`} onClick={() => void deleteItem(item)}><Trash2 size={16} /></button></div>)}</>;
                  })()}
                  <div className="syllabus-modal-actions"><button className="primary" onClick={() => { setRevisionProgressOpen(null); setRevisionProgressSubject(null); setRevisionProgressUnit(null); }}>Done</button></div>
                </section>
              </div>;
            })()}
          </>}

          {page === "Pending" && <>
            <p className="small-text">Choose a subject to view its incomplete units, then choose a unit to view its incomplete topics.</p>
            <Panel title={`Learning log · ${pendingLearningItems.length}`}>
              <PendingTree entries={pendingLearningItems.map((item) => {
                const topic = item.topicId ? topicMap.get(item.topicId) : undefined;
                return { key: item.id, subject: item.subject || "Other subjects", unit: topic?.unit?.trim() || "Other units", title: topic?.title || item.title, action: () => setPage("Timetable"), actionLabel: "Open timetable to complete" };
              })} emptyText="No incomplete learning logs." />
            </Panel>
            <Panel title={`Additional task · ${pendingAdditionalItems.length + additionalTasks.length}`}>
              <PendingTree entries={[
                ...pendingAdditionalItems.map((item) => ({ key: item.id, subject: item.subject || "Other tasks", unit: item.unit?.trim() || "Additional tasks", title: item.title, action: () => void updateItem(item.id, { done: true }), actionLabel: "Mark task complete" })),
                ...additionalTasks.map((task) => ({ key: task.id, subject: "Other tasks", unit: "Additional tasks", title: task.title, action: () => setAdditionalTasks((current) => current.filter((entry) => entry.id !== task.id)), actionLabel: "Remove task" })),
              ]} emptyText="No incomplete additional tasks." />
            </Panel>
            <Panel title={`Revision · ${pendingRevisionItems.length}`}>
              <PendingTree entries={pendingRevisionItems.map((item) => {
                const topic = item.topicId ? topicMap.get(item.topicId) : undefined;
                return { key: item.id, subject: item.subject || "Other subjects", unit: topic?.unit?.trim() || "Other units", title: topic?.title || item.title, action: () => void updateItem(item.id, { done: true }), actionLabel: "Mark revision complete" };
              })} emptyText="No incomplete revisions." />
            </Panel>
            <Panel title={`Exams · ${pendingExamItems.length}`}>
              <PendingTree entries={pendingExamItems.map(({ key, exam, subject, topic }) => ({ key, subject, unit: topic.unit?.trim() || "Other units", title: topic.title, action: () => void setExamPrepared(exam, subject, topic.id, true), actionLabel: `Mark prepared for ${exam.title}` }))} emptyText="No incomplete exam preparation items." />
            </Panel>
          </>}
          {page === "Exams" && <>
            <Panel title="Add an examination">
              <form className="exam-form" onSubmit={saveExam}>
                <Field label="Exam name"><input value={examTitle} onChange={(event) => setExamTitle(event.target.value)} placeholder="e.g. Final examinations" required /></Field>
                <p className="small-text">Set a date and time for each subject, then select the units or topics included in that exam.</p>
                {!subjects.length && <Empty text="Add subjects before creating an examination." />}
                {subjects.map((entry) => {
                  const draft = getExamDraft(entry.title);
                  const subjectTopics = topics.filter((topic) => topic.subject === entry.title);
                  const selectedTopics = subjectTopics.filter((topic) => draft.topicIds.includes(topic.id));
                  const prepared = new Set(draft.preparedTopicIds);
                  return <section className="exam-subject-draft" key={entry.id}>
                    <div className="exam-subject-fields">
                      <b>{entry.title}</b>
                      <label className="compact-field">Exam date<input type="date" value={draft.date} onChange={(event) => updateExamDraft(entry.title, { date: event.target.value })} /></label>
                      <label className="compact-field">Time<input type="time" value={draft.time} onChange={(event) => updateExamDraft(entry.title, { time: event.target.value })} /></label>
                    </div>
                    <div className="exam-portion-row">
                      <span className="small-text">Syllabus portion</span>
                      <button type="button" className="text-button" disabled={!subjectTopics.length} onClick={() => setExamPickerSubject(entry.title)}>
                        {draft.topicIds.length ? `Choose portion · ${draft.topicIds.length} selected` : "Choose units/topics"}
                      </button>
                    </div>
                    {selectedTopics.length > 0 && <>
                      <ProgressRow label={`${entry.title} preparation`} done={selectedTopics.filter((topic) => prepared.has(topic.id)).length} total={selectedTopics.length} />
                      <div className="checklist">{selectedTopics.map((topic) => <label key={topic.id}><input type="checkbox" checked={prepared.has(topic.id)} onChange={(event) => {
                        const next = new Set(draft.preparedTopicIds);
                        if (event.target.checked) next.add(topic.id);
                        else next.delete(topic.id);
                        updateExamDraft(entry.title, { preparedTopicIds: [...next] });
                      }} />{topic.unit ? `${topic.unit} · ` : ""}{topic.title}</label>)}</div>
                    </>}
                    {!subjectTopics.length && <span className="small-text">No syllabus topics added for this subject.</span>}
                  </section>;
                })}
                <button className="primary align-end" disabled={!subjects.length}>Add examination</button>
              </form>
            </Panel>
            <Panel title="Examination calendar">{allExams.map((exam) => {
              const examSubjects = getExamSubjects(exam);
              return <div className="exam-card" key={exam.id}>
                <div className="exam-row"><div className="date-box"><b>{new Date(`${exam.date}T00:00:00`).getDate()}</b><small>{new Date(`${exam.date}T00:00:00`).toLocaleDateString(undefined, { month: "short" })}</small></div><div className="exam-details"><b>{exam.title}</b><small>{examSubjects.length} subject(s) · {exam.date} · {exam.date >= today() ? `${Math.ceil((new Date(`${exam.date}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86_400_000)} days left` : "Past examination"}</small></div><button className="text-button" onClick={() => void editExam(exam)}>Edit</button><button className="icon-button" aria-label={`Delete ${exam.title}`} onClick={() => void deleteExam(exam)}><Trash2 size={16} /></button></div>
                <div className="exam-portion-row"><span className="small-text">{examSubjects.length} subject(s) included</span><button type="button" className="text-button" onClick={() => { setCalendarExamSubject(null); setCalendarExamUnit(null); setCalendarExamOpen(exam.id); }}>View subjects</button></div>
              </div>;
            })}{!allExams.length && <Empty text="Your examinations will appear here." />}</Panel>
          </>}

          {page === "Settings" && <>
            <Panel title="Profile">
              <p className="small-text">Keep your StudyFlow profile up to date. Your name appears in your welcome message and profile card.</p>
              <form className="form-grid" onSubmit={(event) => { event.preventDefault(); void saveProfile(); }}>
                <Field label="Your name"><input type="text" value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="Enter your name" maxLength={60} required /></Field>
                <Field label="Email address"><input type="email" value={user.email || ""} readOnly /></Field>
                <button className="primary align-end">Save profile</button>
              </form>
            </Panel>
            <Panel title="Appearance">
              <p className="small-text">Choose the look that feels comfortable for your study sessions.</p>
              <div className="settings-choice-row">
                <button type="button" className={theme === "light" ? "theme-choice selected" : "theme-choice"} onClick={() => setTheme("light")}><span className="theme-preview light-preview" /><span><b>Light mode</b><small>Bright and clear</small></span>{theme === "light" && <CheckCircle2 size={18} />}</button>
                <button type="button" className={theme === "dark" ? "theme-choice selected" : "theme-choice"} onClick={() => setTheme("dark")}><span className="theme-preview dark-preview" /><span><b>Dark mode</b><small>Easy on the eyes</small></span>{theme === "dark" && <CheckCircle2 size={18} />}</button>
              </div>
            </Panel>
            <Panel title="Reminders">
              <p className="small-text">Register this device for push notifications. Once a secure server-side reminder scheduler is connected, notifications can arrive even when StudyFlow is closed.</p>
              <div className="settings-reminder-row"><div><b>Browser notifications</b><small>{typeof Notification === "undefined" ? "Not supported in this browser" : Notification.permission === "granted" ? "Browser permission granted · device registration available" : Notification.permission === "denied" ? "Blocked in browser settings" : "Not enabled yet"}</small></div><button type="button" className="primary" disabled={typeof Notification === "undefined"} onClick={() => void requestReminders()}>{typeof Notification !== "undefined" && Notification.permission === "granted" ? "Check permission" : typeof Notification !== "undefined" && Notification.permission === "denied" ? "Show how to unblock" : "Enable reminders"}</button></div>
            </Panel>
          </>}
          {page === "Analytics" && <>
            <div className="stats"><Stat icon={CheckCircle2} label="Topics complete" value={topics.filter((topic) => topic.done).length} /><Stat icon={Clock3} label="Study minutes logged" value={totalTopicMinutes} /><Stat icon={BookOpen} label="Subjects" value={subjects.length} /><Stat icon={Repeat2} label="Revisions complete" value={items.filter((item) => item.type === "revision" && item.done).length} /></div>
            <Panel title="Subject and unit progress">{subjectsWithTopics.map((entry) => <button type="button" className="pending-tree-toggle" key={entry.id} onClick={() => { setAnalyticsProgressSubject(entry.title); setAnalyticsProgressUnit(null); }}><b>{entry.title}</b><span>›</span></button>)}{!subjectsWithTopics.length && <Empty text="Add topics to see academic progress." />}</Panel>
            <Panel title="Study time by subject">{subjects.map((entry) => {const minutes = items.filter((item) => item.subject === entry.title && ["study", "learning", "revision"].includes(item.type) && item.done).reduce((sum, item) => sum + (Number(item.duration) || 0), 0); const maximum = Math.max(1, ...subjects.map((subjectEntry) => items.filter((item) => item.subject === subjectEntry.title && ["study", "learning", "revision"].includes(item.type) && item.done).reduce((sum, item) => sum + (Number(item.duration) || 0), 0))); return <div className="chart-row" key={entry.id}><span>{entry.title}</span><div className="progress"><span style={{ width: `${minutes / maximum * 100}%` }} /></div><b>{minutes} min</b></div>;})}{!subjects.length && <Empty text="Add subjects to see time statistics." />}</Panel>
            <Panel title="Learning and revision totals"><div className="subject-row"><b>Learning records</b><span>{items.filter((item) => item.type === "learning").length}</span></div><div className="subject-row"><b>Revision sessions</b><span>{items.filter((item) => item.type === "revision").length} total · {items.filter((item) => item.type === "revision" && item.done).length} complete</span></div><div className="subject-row"><b>Study tasks</b><span>{items.filter((item) => item.type === "study").length} total · {items.filter((item) => item.type === "study" && item.done).length} complete</span></div></Panel>
          </>}
        </div>
        <footer>StudyFlow · Your plans and progress belong to your account.</footer>
      </main>
      {reviewingDraft && <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewingDraftId(null); }}>
        <section className="syllabus-modal" role="dialog" aria-modal="true" aria-labelledby="syllabus-review-title">
          <div className="panel-head"><h3 id="syllabus-review-title">Review syllabus · {reviewingDraft.name || "New subject"}</h3><button className="icon-button" aria-label="Close review" onClick={() => setReviewingDraftId(null)}>×</button></div>
          <p className="small-text">Edit the extracted text below. The unit and topic outline updates as you edit.</p>
          <label className="field">Extracted text<textarea value={reviewingDraft.preview} onChange={(event) => updateSubjectDraft(reviewingDraft.id, { preview: event.target.value })} autoFocus /></label>
          {syllabusReview.length > 0 && <div className="syllabus-outline" aria-live="polite"><b>Unit and topic preview</b>{syllabusReview.map((unit, index) => <section key={`${unit.title}-${index}`}><strong>{unit.title}</strong><ul>{unit.topics.map((topic) => <li key={`${unit.title}-${topic}`}>{topic}</li>)}</ul></section>)}</div>}
          <div className="syllabus-modal-actions">
            <button className="text-button" onClick={() => setReviewingDraftId(null)}>Close</button>
            <button className="primary" disabled={!reviewingDraft.name.trim() || !reviewingDraft.preview.trim()} onClick={() => void saveSubjectDraft(reviewingDraft, true)}>Import reviewed syllabus</button>
          </div>
        </section>
      </div>}
      {calendarExamOpen && (() => {
        const exam = allExams.find((entry) => entry.id === calendarExamOpen);
        if (!exam) return null;
        const examSubjects = getExamSubjects(exam);
        return <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setCalendarExamOpen(null); setCalendarExamSubject(null); setCalendarExamUnit(null); } }}>
          <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-exam-title">
            <div className="panel-head"><h3 id="calendar-exam-title">{exam.title} · Subjects</h3><button type="button" className="icon-button" aria-label="Close examination subjects" onClick={() => { setCalendarExamOpen(null); setCalendarExamSubject(null); setCalendarExamUnit(null); }}>×</button></div>
            {calendarExamSubject === null ? examSubjects.map((entry) => {
              const count = entry.topicIds.filter((id) => topicMap.has(id)).length;
              return <button type="button" className="pending-tree-toggle" key={entry.subject} onClick={() => setCalendarExamSubject(entry.subject)}><b>{entry.subject}</b><span className="small-text">{count} topic(s)</span><span>›</span></button>;
            }) : calendarExamUnit === null ? (() => {
              const entry = examSubjects.find((subject) => subject.subject === calendarExamSubject);
              const examTopics = entry ? entry.topicIds.map((id) => topicMap.get(id)).filter((topic): topic is StudyItem => Boolean(topic)) : [];
              const units = [...new Set(examTopics.map((topic) => topic.unit?.trim() || "Other topics"))];
              return <><button type="button" className="text-button" onClick={() => setCalendarExamSubject(null)}>‹ Back to subjects</button>{units.map((unit) => <button type="button" className="pending-tree-toggle" key={unit} onClick={() => setCalendarExamUnit(unit)}><b>{unit}</b><span className="small-text">{examTopics.filter((topic) => (topic.unit?.trim() || "Other topics") === unit).length} topic(s)</span><span>›</span></button>)}</>;
            })() : (() => {
              const entry = examSubjects.find((subject) => subject.subject === calendarExamSubject);
              const selected = entry ? entry.topicIds.map((id) => topicMap.get(id)).filter((topic): topic is StudyItem => Boolean(topic)).filter((topic) => (topic.unit?.trim() || "Other topics") === calendarExamUnit) : [];
              return <><button type="button" className="text-button" onClick={() => setCalendarExamUnit(null)}>‹ Back to units</button>{selected.map((topic) => <div className="task-row" key={topic.id}><div className="task-main"><b>{topic.title}</b></div><button type="button" className="check" aria-label={`Mark ${topic.title} prepared`} onClick={() => void setExamPrepared(exam, entry!.subject, topic.id, !entry!.preparedTopicIds.includes(topic.id))}>{entry!.preparedTopicIds.includes(topic.id) ? <CheckCircle2 size={18}/> : <span/>}</button></div>)}</>;
            })()}
            <div className="syllabus-modal-actions"><button type="button" className="primary" onClick={() => { setCalendarExamOpen(null); setCalendarExamSubject(null); setCalendarExamUnit(null); }}>Done</button></div>
          </section>
        </div>;
      })()}
      {subjectTopicsPicker && (() => {
        const subject = subjects.find((entry) => entry.id === subjectTopicsPicker);
        if (!subject) return null;
        const rows = topics.filter((topic) => topic.subject === subject.title);
        const units = [...new Set(rows.map((topic) => topic.unit?.trim()).filter(Boolean))] as string[];
        const selected = subjectSyllabusUnit === "Other topics" ? rows.filter((topic) => !topic.unit?.trim()) : rows.filter((topic) => topic.unit?.trim() === subjectSyllabusUnit);
        return <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSubjectTopicsPicker(null); setSubjectSyllabusUnit(null); } }}>
          <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="subject-topics-title">
            <div className="panel-head"><h3 id="subject-topics-title">{subject.title} · {subjectSyllabusUnit ? "Topics" : "Syllabus"}</h3><button className="icon-button" aria-label="Close syllabus" onClick={() => { setSubjectTopicsPicker(null); setSubjectSyllabusUnit(null); }}>×</button></div>
            {subjectSyllabusUnit === null ? <>
              {units.map((unit) => { const unitTopics = rows.filter((topic) => topic.unit?.trim() === unit); const percent = unitTopics.length ? Math.round(unitTopics.filter((topic) => topic.done).length / unitTopics.length * 100) : 0; return <button type="button" className="pending-tree-toggle" key={unit} onClick={() => setSubjectSyllabusUnit(unit)}><b>{unit}</b><span className="small-text">{percent}% complete · {unitTopics.filter((topic) => topic.done).length}/{unitTopics.length} topics</span><span>›</span></button>; })}
              {rows.some((topic) => !topic.unit?.trim()) && (() => { const otherTopics = rows.filter((topic) => !topic.unit?.trim()); const percent = Math.round(otherTopics.filter((topic) => topic.done).length / otherTopics.length * 100); return <button type="button" className="pending-tree-toggle" onClick={() => setSubjectSyllabusUnit("Other topics")}><b>Other topics</b><span className="small-text">{percent}% complete · {otherTopics.filter((topic) => topic.done).length}/{otherTopics.length} topics</span><span>›</span></button>; })()}
              {!rows.length && <Empty text="No syllabus topics have been added for this subject." />}
            </> : <>
              <button type="button" className="text-button" onClick={() => setSubjectSyllabusUnit(null)}>‹ Back to units</button>
              {selected.map((topic) => <TopicRow key={topic.id} topic={topic} onToggle={() => void updateItem(topic.id, { done: !topic.done })} onEdit={() => void editTopic(topic)} onDelete={() => void deleteItem(topic)} />)}
              {!selected.length && <Empty text="No topics in this unit." />}
            </>}
            <div className="syllabus-modal-actions"><button className="primary" onClick={() => { setSubjectTopicsPicker(null); setSubjectSyllabusUnit(null); }}>Close</button></div>
          </section>
        </div>;
      })()}
      {analyticsProgressSubject && (() => {
        const subjectTopics = topics.filter((topic) => topic.subject === analyticsProgressSubject);
        const units = [...new Set(subjectTopics.map((topic) => topic.unit?.trim()).filter(Boolean))] as string[];
        const selected = analyticsProgressUnit === "Other topics" ? subjectTopics.filter((topic) => !topic.unit?.trim()) : subjectTopics.filter((topic) => topic.unit?.trim() === analyticsProgressUnit);
        const close = () => { setAnalyticsProgressSubject(null); setAnalyticsProgressUnit(null); };
        return <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="analytics-progress-title">
            <div className="panel-head"><h3 id="analytics-progress-title">{analyticsProgressSubject} · {analyticsProgressUnit ? "Topics" : "Unit progress"}</h3><button type="button" className="icon-button" aria-label="Close progress" onClick={close}>×</button></div>
            {analyticsProgressUnit === null ? <>
              {units.map((unit) => { const rows = subjectTopics.filter((topic) => topic.unit?.trim() === unit); const percent = rows.length ? Math.round(rows.filter((topic) => topic.done).length / rows.length * 100) : 0; return <button type="button" className="pending-tree-toggle" key={unit} onClick={() => setAnalyticsProgressUnit(unit)}><span><b>{unit}</b><small className="small-text">{percent}% complete · {rows.filter((topic) => topic.done).length}/{rows.length} topics</small></span><span>›</span></button>; })}
              {subjectTopics.some((topic) => !topic.unit?.trim()) && (() => { const rows = subjectTopics.filter((topic) => !topic.unit?.trim()); const done = rows.filter((topic) => topic.done).length; return <button type="button" className="pending-tree-toggle" onClick={() => setAnalyticsProgressUnit("Other topics")}><span><b>Other topics</b><small className="small-text">{Math.round(done / rows.length * 100)}% complete · {done}/{rows.length} topics</small></span><span>›</span></button>; })()}
              {!subjectTopics.length && <Empty text="No topics found for this subject." />}
            </> : <>
              <button type="button" className="text-button" onClick={() => setAnalyticsProgressUnit(null)}>‹ Back to units</button>
              {selected.map((topic) => <div className={topic.done ? "task-row done" : "task-row"} key={topic.id}><button type="button" className="check" aria-label={topic.done ? "Mark topic incomplete" : "Mark topic complete"} onClick={() => void updateItem(topic.id, { done: !topic.done })}>{topic.done ? <CheckCircle2 size={20}/> : <span/>}</button><div className="task-main"><b>{topic.title}</b><small>{topic.done ? "Completed" : "Incomplete"}</small></div></div>)}
              {!selected.length && <Empty text="No topics in this unit." />}
            </>}
            <div className="syllabus-modal-actions"><button type="button" className="primary" onClick={close}>Close</button></div>
          </section>
        </div>;
      })()}
            {revisionPicker && (() => {
        const exam = allExams.find((entry) => entry.id === revisionPicker.examId);
        const examSubject = exam && getExamSubjects(exam).find((entry) => entry.subject === revisionPicker.subject);
        const examTopics = examSubject ? examSubject.topicIds.map((id) => topicMap.get(id)).filter((topic): topic is StudyItem => Boolean(topic)) : [];
        const chosen = new Set(revisionSelections[revisionPicker.examId]?.[revisionPicker.subject] || []);
        return <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRevisionPicker(null); }}>
          <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="revision-picker-title">
            <div className="panel-head"><h3 id="revision-picker-title">Choose revision topics · {revisionPicker.subject}</h3><button className="icon-button" aria-label="Close revision topic selector" onClick={() => setRevisionPicker(null)}>×</button></div>
            <label className="checklist"><input type="checkbox" checked={examTopics.length > 0 && examTopics.every((topic) => chosen.has(topic.id))} onChange={(event) => setRevisionSelections((current) => ({ ...current, [revisionPicker.examId]: { ...(current[revisionPicker.examId] || {}), [revisionPicker.subject]: event.target.checked ? examTopics.map((topic) => topic.id) : [] } }))} />Select all topics</label>
            {examTopics.map((topic) => <label className="checklist" key={topic.id}><input type="checkbox" checked={chosen.has(topic.id)} onChange={(event) => toggleRevisionTopic(revisionPicker.examId, revisionPicker.subject, topic.id, event.target.checked)} />{topic.unit ? `${topic.unit} · ` : ""}{topic.title}</label>)}
            {!examTopics.length && <Empty text="No topics were selected for this subject in the Exams tab." />}
            <div className="syllabus-modal-actions"><button className="primary" onClick={() => setRevisionPicker(null)}>Done · {chosen.size} selected</button></div>
          </section>
        </div>;
      })()}
      {examPickerSubject && examPickerDraft && <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setExamPickerSubject(null); }}>
        <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="exam-picker-title">
          <div className="panel-head"><h3 id="exam-picker-title">Choose portion · {examPickerSubject}</h3><button className="icon-button" aria-label="Close portion selector" onClick={() => setExamPickerSubject(null)}>×</button></div>
          <p className="small-text">Select a whole unit or choose individual topics. Selected topics will appear as preparation checkboxes.</p>
          {(() => {
            const units = [...new Set(examPickerTopics.map((topic) => topic.unit?.trim()).filter(Boolean))] as string[];
            const unassigned = examPickerTopics.filter((topic) => !topic.unit?.trim());
            const renderUnit = (unit: string, unitTopics: StudyItem[]) => {
              const ids = new Set(examPickerDraft.topicIds);
              const allSelected = unitTopics.length > 0 && unitTopics.every((topic) => ids.has(topic.id));
              return <section className="exam-picker-unit" key={unit}>
                <label className="exam-picker-unit-title"><input type="checkbox" checked={allSelected} onChange={(event) => toggleExamUnit(examPickerSubject, unitTopics, event.target.checked)} />{unit}</label>
                <div className="checklist">{unitTopics.map((topic) => <label key={topic.id}><input type="checkbox" checked={ids.has(topic.id)} onChange={(event) => toggleExamTopic(examPickerSubject, topic.id, event.target.checked)} />{topic.title}</label>)}</div>
              </section>;
            };
            return <>
              {units.map((unit) => renderUnit(unit, examPickerTopics.filter((topic) => topic.unit?.trim() === unit)))}
              {unassigned.length > 0 && renderUnit("Other topics", unassigned)}
              {!examPickerTopics.length && <Empty text="No syllabus topics have been added to this subject." />}
            </>;
          })()}
          <div className="syllabus-modal-actions"><button className="primary" onClick={() => setExamPickerSubject(null)}>Done</button></div>
        </section>
      </div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function PendingTree({ entries, emptyText }: {
  entries: Array<{ key: string; subject: string; unit: string; title: string; action: () => void; actionLabel: string }>;
  emptyText: string;
}) {
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const groups = new Map<string, Map<string, typeof entries>>();
  entries.forEach((entry) => {
    if (!groups.has(entry.subject)) groups.set(entry.subject, new Map());
    const units = groups.get(entry.subject)!;
    if (!units.has(entry.unit)) units.set(entry.unit, []);
    units.get(entry.unit)!.push(entry);
  });
  const sortedGroups = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  const selectedUnits = selectedSubject ? groups.get(selectedSubject) : undefined;
  const selectedTopics = selectedSubject && selectedUnit ? selectedUnits?.get(selectedUnit) || [] : [];
  const closePopup = () => { setSelectedSubject(null); setSelectedUnit(null); };
  if (!entries.length) return <Empty text={emptyText} />;
  return <>
    <div className="pending-tree">
      {sortedGroups.map(([subject, units]) => (
        <button type="button" className="pending-tree-toggle" key={subject} onClick={() => { setSelectedSubject(subject); setSelectedUnit(null); }}>
          <b>{subject}</b><span className="small-text">{[...units.values()].reduce((sum, rows) => sum + rows.length, 0)} pending</span><span aria-hidden="true">›</span>
        </button>
      ))}
    </div>
    {selectedSubject && <div className="syllabus-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closePopup(); }}>
      <section className="syllabus-modal exam-picker-modal" role="dialog" aria-modal="true" aria-labelledby="pending-popup-title">
        <div className="panel-head">
          <div>
            {selectedUnit && <button type="button" className="text-button" onClick={() => setSelectedUnit(null)}>‹ Back to units</button>}
            <h3 id="pending-popup-title">{selectedUnit || selectedSubject}</h3>
          </div>
          <button type="button" className="icon-button" aria-label="Close pending popup" onClick={closePopup}>×</button>
        </div>
        {!selectedUnit && selectedUnits && [...selectedUnits.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([unit, topics]) => (
          <button type="button" className="pending-tree-toggle" key={unit} onClick={() => setSelectedUnit(unit)}>
            <b>{unit}</b><span className="small-text">{topics.length} incomplete topic(s)</span><span aria-hidden="true">›</span>
          </button>
        ))}
        {selectedUnit && selectedTopics.map((topic) => <div className="task-row" key={topic.key}>
          <div className="task-main"><b>{topic.title}</b></div>
          <button type="button" className="check" aria-label={topic.actionLabel} title={topic.actionLabel} onClick={topic.action}><CheckCircle2 size={18} /></button>
        </div>)}
        {selectedUnit && !selectedTopics.length && <Empty text="No incomplete topics in this unit." />}
      </section>
    </div>}
  </>;
}

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number | string }) {
  return <div className="stat-card"><div className="stat-icon"><Icon size={19} /></div><div><strong>{value}</strong><small>{label}</small></div></div>;
}
function Panel({ title, children, action, actionText }: { title: string; children: React.ReactNode; action?: () => void; actionText?: string }) {
  return <section className="panel"><div className="panel-head"><h3>{title}</h3>{action && <button className="text-button" onClick={action}>{actionText}</button>}</div>{children}</section>;
}
function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={wide ? "field wide" : "field"}>{label}{children}</label>;
}
function Empty({ text }: { text: string }) {
  return <div className="empty"><div className="empty-icon"><BookOpen size={22} /></div><p>{text}</p></div>;
}
function Task({ item, onToggle, onDelete }: { item: StudyItem; onToggle: () => void; onDelete: () => void }) {
  return <div className={item.done ? "task-row done" : "task-row"}><button className="check" aria-label={item.done ? "Mark pending" : "Mark complete"} onClick={onToggle}>{item.done ? <CheckCircle2 size={20} /> : <span />}</button><div className="task-main"><b>{item.title}</b><small>{[item.subject, item.date, item.duration ? `${item.duration} min` : "", item.originalDate ? `Originally ${item.originalDate}` : ""].filter(Boolean).join(" · ")}</small>{item.notes && <p>{item.notes}</p>}</div><button className="icon-button" aria-label={`Delete ${item.title}`} onClick={onDelete}><Trash2 size={16} /></button></div>;
}
function TopicRow({ topic, onEdit, onDelete }: { topic: StudyItem; onToggle?: () => void; onEdit: () => void; onDelete: () => void }) {
  return <div className={topic.done ? "task-row done" : "task-row"}><span className="check" aria-label={topic.done ? "Completed from learning log" : "Not yet completed from learning log"} title="Completion is controlled by Learning Log"><CheckCircle2 size={20} /></span><div className="task-main"><b>{topic.title}</b><small>{topic.unit || "No unit"} · {topic.duration || 45} min · {topic.done ? "Completed via Learning Log" : "Incomplete"}</small></div><button className="text-button" onClick={onEdit}>Edit</button><button className="icon-button" aria-label={`Delete ${topic.title}`} onClick={onDelete}><Trash2 size={16} /></button></div>;
}
function ProgressRow({ label, done, total, onToggle }: { label: string; done: number; total: number; onToggle?: () => void }) {
  const percent = total ? Math.round(done / total * 100) : 0;
  const allDone = total > 0 && done === total;
  return <div className="progress-row"><div className="progress-head"><b>{label}</b>{onToggle && <button className="text-button progress-action" aria-label={allDone ? `Mark ${label} incomplete` : `Mark ${label} complete`} onClick={onToggle}>{allDone ? "Mark incomplete" : "Mark complete"}</button>}<strong>{done}/{total} · {percent}%</strong></div><div className="progress"><span style={{ width: `${percent}%` }} /></div></div>;
}
function ExamSummary({ exam, topicMap }: { exam: Exam; topicMap: Map<string, StudyItem> }) {
  const examSubjects = getExamSubjects(exam);
  const total = examSubjects.reduce((sum, entry) => sum + entry.topicIds.length, 0);
  const done = examSubjects.reduce((sum, entry) => sum + entry.topicIds.filter((id) => entry.preparedTopicIds.includes(id) && topicMap.has(id)).length, 0);
  return <div className="exam-row"><div className="date-box"><b>{new Date(`${exam.date}T00:00:00`).getDate()}</b><small>{new Date(`${exam.date}T00:00:00`).toLocaleDateString(undefined, { month: "short" })}</small></div><div><b>{exam.title}</b><small>{examSubjects.map((entry) => entry.subject).join(", ")} · {Math.ceil((new Date(`${exam.date}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86_400_000)} days · {done}/{total} topics ready</small></div></div>;
}
