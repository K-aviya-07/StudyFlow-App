export type SyllabusUnit = {
  title: string;
  topics: string[];
};

export function parseSyllabusText(text: string): SyllabusUnit[] {
  const units: SyllabusUnit[] = [];
  let currentUnit: SyllabusUnit | undefined;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
      .replace(/^(?:[-•*]\s*|\d+(?:\.\d+)*[.)]?\s*)/, "")
      .trim();
    if (line.length < 3 || line.length >= 180) continue;

    if (/^(unit|chapter|module)\s+[\w.-]+(?:\s*[:–—-]\s*|\s+)?/i.test(line)) {
      currentUnit = { title: line, topics: [] };
      units.push(currentUnit);
      continue;
    }

    if (!currentUnit) {
      currentUnit = { title: "Other topics", topics: [] };
      units.push(currentUnit);
    }
    if (!currentUnit.topics.some((topic) => topic.toLocaleLowerCase() === line.toLocaleLowerCase())) {
      currentUnit.topics.push(line);
    }
  }

  return units.filter((unit) => unit.topics.length > 0);
}
