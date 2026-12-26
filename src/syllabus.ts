export type SyllabusUnit = {
  title: string;
  topics: string[];
};

const UNIT_PATTERNS = [
  /^(?:unit|chapter|module|part|section)\\s*(?:[-–—:]\\s*)?(?:[ivxlcdm]+|\\d+(?:\\.\\d+)*|[a-z])?(?:\\s*[:–—.)-]\\s*|\\s+)?/i,
  /^(?:unit|chapter|module|part|section)\\s*[-–—:]\\s*(?:[ivxlcdm]+|\\d+|[a-z])\\b/i,
];

function cleanLine(raw: string): string {
  return raw
    .replace(/\\u00a0/g, " ")
    .replace(/[\\t ]+/g, " ")
    .replace(/^\\s*[•●▪◦*-]+\\s*/, "")
    .replace(/^\\s*\\d+(?:\\.\\d+)*[.)]\\s*/, "")
    .replace(/\\s*\\.{2,}\\s*\\d+\\s*$/, "")
    .replace(/\\s+\\d{1,3}\\s*$/, "")
    .trim();
}

function isNoise(line: string): boolean {
  if (line.length < 3 || line.length > 220) return true;
  if (/^(?:page\\s*)?\\d+(?:\\s*(?:of|\\/)\\s*\\d+)?$/i.test(line)) return true;
  if (/^(?:contents|table of contents|syllabus|course outcomes?|learning outcomes?)$/i.test(line)) return true;
  if (/^https?:\\/\\//i.test(line)) return true;
  return false;
}

function isUnitHeading(line: string): boolean {
  return UNIT_PATTERNS.some((pattern) => pattern.test(line)) ||
    /^(?:course content|course outline|detailed syllabus|theory syllabus|practical syllabus)\\s*:?$/i.test(line);
}

function normalized(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();
}

export function parseSyllabusText(text: string): SyllabusUnit[] {
  const units: SyllabusUnit[] = [];
  let currentUnit: SyllabusUnit | undefined;
  const seenByUnit = new Map<string, Set<string>>();

  for (const rawLine of text.split(/\\r?\\n/)) {
    const line = cleanLine(rawLine);
    if (isNoise(line)) continue;

    if (isUnitHeading(line)) {
      // Avoid treating repeated page headers as separate units.
      const key = normalized(line);
      if (units.some((unit) => normalized(unit.title) === key)) {
        currentUnit = units.find((unit) => normalized(unit.title) === key);
      } else {
        currentUnit = { title: line, topics: [] };
        units.push(currentUnit);
        seenByUnit.set(key, new Set());
      }
      continue;
    }

    // Ignore common document metadata and standalone numbering.
    if (/^(?:semester|subject code|course code|credits?|hours?)\\s*[:：-]/i.test(line)) continue;
    if (/^\\d+(?:\\.\\d+)*$/.test(line)) continue;

    if (!currentUnit) {
      currentUnit = { title: "Other topics", topics: [] };
      units.push(currentUnit);
      seenByUnit.set(normalized(currentUnit.title), new Set());
    }

    const unitKey = normalized(currentUnit.title);
    const seen = seenByUnit.get(unitKey) ?? new Set<string>();
    const topicKey = normalized(line);
    if (topicKey && !seen.has(topicKey)) {
      currentUnit.topics.push(line);
      seen.add(topicKey);
      seenByUnit.set(unitKey, seen);
    }
  }

  return units.filter((unit) => unit.topics.length > 0);
}
