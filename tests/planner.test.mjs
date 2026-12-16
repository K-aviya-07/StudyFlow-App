import assert from "node:assert/strict";
import test from "node:test";
import { createStudyPlan, getUnplannedTopics } from "../.test-build/planner.js";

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
