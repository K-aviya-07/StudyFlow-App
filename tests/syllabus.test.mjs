import assert from "node:assert/strict";
import test from "node:test";
import { parseSyllabusText } from "../.test-build/syllabus.js";

test("groups reviewed syllabus text into units and topics", () => {
  assert.deepEqual(
    parseSyllabusText([
      "UNIT 1: Cell Biology",
      "1.1 Cell structure",
      "- Cell membrane",
      "Unit 2 - Genetics",
      "DNA replication",
    ].join("\n")),
    [
      { title: "UNIT 1: Cell Biology", topics: ["Cell structure", "Cell membrane"] },
      { title: "Unit 2 - Genetics", topics: ["DNA replication"] },
    ],
  );
});

test("keeps ungrouped topics and removes duplicate topics within a unit", () => {
  assert.deepEqual(
    parseSyllabusText("Introductory concepts\nUnit 1\nTopic A\nTopic A"),
    [
      { title: "Other topics", topics: ["Introductory concepts"] },
      { title: "Unit 1", topics: ["Topic A"] },
    ],
  );
});

test("drops empty units and short/page-number noise", () => {
  assert.deepEqual(parseSyllabusText("1\nUnit 1\nUnit 2\nA useful topic"), [
    { title: "Unit 2", topics: ["A useful topic"] },
  ]);
});
