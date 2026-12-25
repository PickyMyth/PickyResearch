import {
  kinds,
  statuses,
  type Point,
  type RecordData,
  type IdeaData,
} from "../src/model";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const bad = (message: string): never => {
  throw new HttpError(400, message);
};
const obj = (x: unknown): Record<string, unknown> =>
  x !== null && typeof x === "object" && !Array.isArray(x)
    ? (x as Record<string, unknown>)
    : bad("Expected an object.");
const str = (x: unknown, limit = 20000): string =>
  typeof x === "string" && x.length <= limit
    ? x
    : bad("Invalid or oversized text field.");
const arr = (x: unknown): unknown[] =>
  Array.isArray(x) ? x : bad("Expected a list.");
const id = (x: unknown): string => {
  const s = str(x, 36);
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
    s,
  )
    ? s
    : bad("Invalid identifier.");
};
const version = (x: unknown): number =>
  typeof x === "number" && Number.isSafeInteger(x) && x >= 0
    ? x
    : bad("Invalid version.");
function choice<T extends string>(x: unknown, values: readonly T[]): T {
  return values.includes(x as T) ? (x as T) : bad("Invalid option.");
}
function point(x: unknown): Point {
  const p = obj(x);
  return {
    id: id(p.id),
    kind: choice(p.kind, kinds),
    source: choice(p.source, ["Reported", "Observed"] as const),
    text: str(p.text).trim(),
    tags: [
      ...new Set(
        arr(p.tags)
          .map((t) => str(t, 80).trim())
          .filter(Boolean),
      ),
    ],
  };
}
export function validateRecord(x: unknown): RecordData {
  const r = obj(x),
    f = obj(r.fields),
    name = str(r.name, 240).trim(),
    points = arr(r.points).map(point);
  if (!name) bad("Business name is required.");
  if (points.some((p) => !p.text)) bad("Points cannot be empty.");
  if (new Set(points.map((p) => p.id)).size !== points.length)
    bad("Duplicate point identifiers.");
  const visitDate = str(r.visitDate, 10);
  if (visitDate && !/^\d{4}-\d{2}-\d{2}$/.test(visitDate))
    bad("Invalid visit date.");
  return {
    id: id(r.id),
    version: version(r.version),
    name,
    category: str(r.category, 200),
    locality: str(r.locality, 200),
    visitDate,
    researcher: str(r.researcher, 120),
    points,
    createdAt: "",
    updatedAt: "",
    fields: {
      products: str(f.products),
      digital: str(f.digital),
      practices: str(f.practices),
      notes: str(f.notes),
      custom: arr(f.custom).map((c) => {
        const a = obj(c);
        return { label: str(a.label, 150), value: str(a.value) };
      }),
    },
  };
}
export function validateIdea(x: unknown): IdeaData {
  const r = obj(x),
    title = str(r.title, 240).trim();
  if (!title) bad("Title is required.");
  return {
    id: id(r.id),
    version: version(r.version),
    title,
    status: choice(r.status, statuses),
    problem: str(r.problem),
    businesses: [...new Set(arr(r.businesses).map(id))],
    pointIds: [...new Set(arr(r.pointIds).map(id))],
    ideas: str(r.ideas),
    solutions: str(r.solutions),
    questions: str(r.questions),
    notes: str(r.notes),
    externalNotes: str(r.externalNotes),
    researcher: "",
    createdAt: "",
    updatedAt: "",
  };
}
