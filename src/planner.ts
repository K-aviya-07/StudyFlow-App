export type PlannableTopic = {
  id: string;
  title: string;
  subject?: string;
  duration?: number;
};

export type ExistingSession = {
  topicId?: string;
  sourceTopicId?: string;
  date?: string;
  startTime?: string;
  duration?: number;
  type?: string;
  done?: boolean;
};

export type PlannedSession = {
  type: "study";
  title: string;
  subject: string;
  date: string;
  duration: number;
  notes: string;
  startTime: string;
  sourceTopicId: string;
  done: false;
  createdAt: number;
};

export type StudyPlan = {
  sessions: PlannedSession[];
  unplanned: PlannableTopic[];
};

export type TimetableActivity = {
  id: string;
  date?: string;
  title: string;
  subject?: string;
  duration?: number;
  type: "learning" | "study";
  preferredStartTime?: string;
  sourceTopicId?: string;
};

export type PlannedActivity = {
  activityId: string;
  type: "learning" | "study";
  title: string;
  subject: string;
  date: string;
  duration: number;
  notes: string;
  startTime: string;
  sourceTopicId?: string;
  done: false;
  createdAt: number;
};

export type SequentialStudyPlan = {
  sessions: PlannedActivity[];
  unplanned: TimetableActivity[];
};

export function getUnplannedTopics<T extends PlannableTopic & { done?: boolean }>(
  topics: T[],
  existingSessions: ExistingSession[],
): T[] {
  const planned = new Set(
    existingSessions
      .filter((session) => session.type === "study")
      .flatMap((session) => [session.topicId, session.sourceTopicId])
      .filter((id): id is string => Boolean(id)),
  );
  return topics.filter((topic) => !planned.has(topic.id) && !topic.done);
}

export function getUnscheduledLearningLogs<T extends ExistingSession & { id: string }>(
  records: T[],
  date: string,
): T[] {
  return records.filter((record) =>
    record.type === "learning" && record.date === date && !record.startTime && !record.done,
  );
}

export function getTopicRangeIds(
  topicIds: string[],
  fromId: string,
  toId: string,
  exceptionIds: string[],
): string[] | null {
  if (Boolean(fromId) !== Boolean(toId)) return null;
  const fromIndex = topicIds.indexOf(fromId);
  const toIndex = topicIds.indexOf(toId);
  if (fromId && (fromIndex < 0 || toIndex < 0)) return null;
  const first = Math.min(fromIndex, toIndex);
  const last = Math.max(fromIndex, toIndex);
  const range = fromId ? topicIds.slice(first, last + 1) : [];
  return [...new Set([...range, ...exceptionIds.filter((id) => topicIds.includes(id))])];
}

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function createStudyPlan({
  topics,
  existingSessions,
  date,
  startTime,
  availableMinutes,
  now = Date.now(),
}: {
  topics: PlannableTopic[];
  existingSessions: ExistingSession[];
  date: string;
  startTime: string;
  availableMinutes: number;
  now?: number;
}): StudyPlan {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !Number.isFinite(availableMinutes) || availableMinutes <= 0) {
    return { sessions: [], unplanned: topics };
  }

  const windowStart = toMinutes(startTime);
  const windowEnd = Math.min(windowStart + availableMinutes, 24 * 60);
  const occupied = existingSessions
    .filter((session) => session.date === date && !session.done && ["study", "revision"].includes(session.type ?? ""))
    .flatMap((session) => {
      if (!session.startTime) return [];
      const start = toMinutes(session.startTime);
      const end = start + Math.max(0, Number(session.duration) || 0);
      return end > windowStart && start < windowEnd ? [{ start, end }] : [];
    })
    .sort((a, b) => a.start - b.start);

  const sessions: PlannedSession[] = [];
  const unplanned: PlannableTopic[] = [];
  let cursor = windowStart;

  for (const topic of topics) {
    const duration = Math.max(5, Number(topic.duration) || 45);
    while (true) {
      const collision = occupied.find(({ start, end }) => cursor < end && cursor + duration > start);
      if (!collision) break;
      cursor = collision.end;
    }

    if (cursor + duration > windowEnd) {
      unplanned.push(topic);
      continue;
    }

    const session: PlannedSession = {
      type: "study",
      title: topic.title,
      subject: topic.subject || "",
      date,
      duration,
      notes: "Auto-planned from syllabus",
      startTime: toTime(cursor),
      sourceTopicId: topic.id,
      done: false,
      createdAt: now + sessions.length,
    };
    sessions.push(session);
    occupied.push({ start: cursor, end: cursor + duration + 5 });
    occupied.sort((a, b) => a.start - b.start);
    cursor += duration + 5;
  }

  return { sessions, unplanned };
}

export function createSequentialStudyPlan({
  activities,
  existingSessions,
  date,
  startTime,
  availableMinutes,
  now = Date.now(),
}: {
  activities: TimetableActivity[];
  existingSessions: ExistingSession[];
  date: string;
  startTime: string;
  availableMinutes: number;
  now?: number;
}): SequentialStudyPlan {
  const dateActivities = activities.filter((activity) => !activity.date || activity.date === date);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !Number.isFinite(availableMinutes) || availableMinutes <= 0) {
    return { sessions: [], unplanned: dateActivities };
  }

  const windowStart = toMinutes(startTime);
  const windowEnd = Math.min(windowStart + availableMinutes, 24 * 60);
  const occupied = existingSessions
    .filter((session) => session.date === date && !session.done && ["study", "revision", "learning"].includes(session.type ?? ""))
    .flatMap((session) => {
      if (!session.startTime) return [];
      const start = toMinutes(session.startTime);
      const end = start + Math.max(0, Number(session.duration) || 0);
      return end > windowStart && start < windowEnd ? [{ start, end }] : [];
    })
    .sort((a, b) => a.start - b.start);

  const sessions: PlannedActivity[] = [];
  const unplanned: TimetableActivity[] = [];
  let cursor = windowStart;

  for (const activity of dateActivities) {
    const duration = Math.max(5, Number(activity.duration) || 45);
    if (activity.preferredStartTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(activity.preferredStartTime)) {
      cursor = Math.max(cursor, toMinutes(activity.preferredStartTime));
    }
    while (true) {
      const collision = occupied.find(({ start, end }) => cursor < end && cursor + duration > start);
      if (!collision) break;
      cursor = collision.end;
    }

    if (cursor + duration > windowEnd) {
      unplanned.push(activity);
      continue;
    }

    sessions.push({
      activityId: activity.id,
      type: activity.type,
      title: activity.title,
      subject: activity.subject || "",
      date,
      duration,
      notes: activity.type === "study" ? "Additional timetable task" : "Scheduled from learning log",
      startTime: toTime(cursor),
      ...(activity.sourceTopicId ? { sourceTopicId: activity.sourceTopicId } : {}),
      done: false,
      createdAt: now + sessions.length,
    });
    occupied.push({ start: cursor, end: cursor + duration + 5 });
    occupied.sort((a, b) => a.start - b.start);
    cursor += duration + 5;
  }

  return { sessions, unplanned };
}
