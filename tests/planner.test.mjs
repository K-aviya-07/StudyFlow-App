import assert from "node:assert/strict";
import test from "node:test";
import {
  createSequentialStudyPlan,
  createStudyPlan,
  getTopicRangeIds,
  getUnplannedTopics,
  getUnscheduledLearningLogs,
} from "../.test-build/planner.js";

const date = "2026-12-16";

test("places sessions around existing revisions and keeps five-minute breaks", () => {
  const plan = createStudyPlan({
    topics: [
      { id: "a", title: "Topic A", duration: 25 },
      { id: "b", title: "Topic B", duration: 30 },
    ],
    existingSessions: [{ date, startTime: "18:30", duration: 30, type: "revision" }],
    date,
    startTime: "18:00",
    availableMinutes: 120,
    now: 1,
  });

  assert.deepEqual(plan.sessions.map((session) => session.startTime), ["18:00", "19:00"]);
  assert.deepEqual(plan.unplanned, []);
});

test("reports topics that do not fit the available time", () => {
  const topics = [
    { id: "a", title: "Topic A", duration: 30 },
    { id: "b", title: "Topic B", duration: 30 },
  ];
  const plan = createStudyPlan({
    topics,
    existingSessions: [],
    date,
    startTime: "18:00",
    availableMinutes: 35,
    now: 1,
  });

  assert.equal(plan.sessions.length, 1);
  assert.deepEqual(plan.unplanned.map((topic) => topic.id), ["b"]);
});

test("ignores completed and different-date tasks when avoiding conflicts", () => {
  const plan = createStudyPlan({
    topics: [{ id: "a", title: "Topic A", duration: 30 }],
    existingSessions: [
      { date, startTime: "18:00", duration: 60, type: "study", done: true },
      { date: "2026-12-17", startTime: "18:00", duration: 60, type: "revision" },
    ],
    date,
    startTime: "18:00",
    availableMinutes: 60,
    now: 1,
  });

  assert.equal(plan.sessions[0].startTime, "18:00");
});

test("leaves all topics unplanned for invalid input", () => {
  const topics = [{ id: "a", title: "Topic A", duration: 30 }];
  const plan = createStudyPlan({
    topics,
    existingSessions: [],
    date,
    startTime: "invalid",
    availableMinutes: 60,
    now: 1,
  });

  assert.deepEqual(plan.sessions, []);
  assert.deepEqual(plan.unplanned, topics);
});

test("does not create another study task for a topic already scheduled manually or automatically", () => {
  const topics = [
    { id: "manual", title: "Manually scheduled" },
    { id: "auto", title: "Auto scheduled" },
    { id: "new", title: "Not scheduled" },
    { id: "done", title: "Completed", done: true },
  ];
  const remaining = getUnplannedTopics(topics, [
    { type: "study", topicId: "manual" },
    { type: "study", sourceTopicId: "auto" },
  ]);
  assert.deepEqual(remaining.map((topic) => topic.id), ["new"]);
});

test("schedules learning-log entries and custom tasks in order with five-minute breaks", () => {
  const plan = createSequentialStudyPlan({
    activities: [
      { id: "log-1", type: "learning", title: "Cell structure", subject: "Biology", duration: 30 },
      { id: "task-1", type: "study", title: "Read a chapter", duration: 20, preferredStartTime: "18:40" },
      { id: "log-2", type: "learning", title: "Cell division", subject: "Biology", duration: 25 },
    ],
    existingSessions: [],
    date,
    startTime: "18:00",
    availableMinutes: 120,
    now: 1,
  });

  assert.deepEqual(plan.sessions.map(({ activityId, startTime }) => [activityId, startTime]), [
    ["log-1", "18:00"],
    ["task-1", "18:40"],
    ["log-2", "19:05"],
  ]);
  assert.deepEqual(plan.unplanned, []);
});

test("leaves activities unplanned when they do not fit the available window", () => {
  const activities = [
    { id: "log-1", type: "learning", title: "Cell structure", duration: 30 },
    { id: "task-1", type: "study", title: "Read a chapter", duration: 20 },
  ];
  const plan = createSequentialStudyPlan({
    activities,
    existingSessions: [],
    date,
    startTime: "18:00",
    availableMinutes: 35,
    now: 1,
  });

  assert.equal(plan.sessions.length, 1);
  assert.deepEqual(plan.unplanned.map(({ id }) => id), ["task-1"]);
});

test("only returns saved, unscheduled learning logs for the selected date", () => {
  const records = [
    { id: "log", type: "learning", date, title: "Saved log" },
    { id: "topic", type: "topic", date, title: "Syllabus topic" },
    { id: "study", type: "study", date, title: "Study task" },
    { id: "scheduled", type: "learning", date, startTime: "18:00" },
    { id: "done", type: "learning", date, done: true },
    { id: "other-date", type: "learning", date: "2026-12-17" },
  ];

  assert.deepEqual(getUnscheduledLearningLogs(records, date).map(({ id }) => id), ["log"]);
});

test("selects an inclusive syllabus topic range and adds exceptions outside it", () => {
  assert.deepEqual(
    getTopicRangeIds(["a", "b", "c", "d"], "b", "c", ["a", "d", "unknown"]),
    ["b", "c", "a", "d"],
  );
  assert.deepEqual(getTopicRangeIds(["a", "b", "c"], "c", "a", []), ["a", "b", "c"]);
  assert.equal(getTopicRangeIds(["a", "b"], "a", "", []), null);
});

test("schedules custom tasks only on their selected date", () => {
  const plan = createSequentialStudyPlan({
    activities: [
      { id: "today", date, type: "study", title: "Today's task", duration: 20 },
      { id: "tomorrow", date: "2026-12-17", type: "study", title: "Tomorrow's task", duration: 20 },
    ],
    existingSessions: [],
    date,
    startTime: "18:00",
    availableMinutes: 60,
    now: 1,
  });

  assert.deepEqual(plan.sessions.map(({ activityId }) => activityId), ["today"]);
  assert.deepEqual(plan.unplanned, []);
});
