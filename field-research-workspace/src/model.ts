import type {ProblemCase} from "./problems-model";
export const kinds = [
  "Problem",
  "Existing solution",
  "Owner/staff feedback",
  "Customer observation",
  "Personal observation",
] as const;
export const statuses = [
  "New idea",
  "Under discussion",
  "Further research needed",
  "Selected",
  "Archived",
] as const;
export type Kind = (typeof kinds)[number];
export type Point = {
  id: string;
  kind: Kind;
  source: "Reported" | "Observed";
  text: string;
  tags: string[];
};
export type Fields = {
  products: string;
  digital: string;
  practices: string;
  notes: string;
  custom: { label: string; value: string }[];
};
export type RecordData = {
  id: string;
  name: string;
  category: string;
  locality: string;
  visitDate: string;
  researcher: string;
  fields: Fields;
  points: Point[];
  createdAt: string;
  updatedAt: string;
  version: number;
  createdBy?: string;
  updatedBy?: string;
};
export type IdeaData = {
  id: string;
  title: string;
  status: (typeof statuses)[number];
  problem: string;
  businesses: string[];
  pointIds: string[];
  ideas: string;
  solutions: string;
  questions: string;
  notes: string;
  externalNotes: string;
  researcher: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  createdBy?: string;
  updatedBy?: string;
};
export type Data = { records: RecordData[]; ideas: IdeaData[]; problems?: ProblemCase[] };
export const uid = () => crypto.randomUUID();
const localDate = () => {
  const d = new Date();
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
};
export const newRecord = (researcher: string): RecordData => ({
  id: uid(),
  name: "",
  category: "",
  locality: "",
  visitDate: localDate(),
  researcher,
  fields: { products: "", digital: "", practices: "", notes: "", custom: [] },
  points: [],
  createdAt: "",
  updatedAt: "",
  version: 0,
});
export const newIdea = (): IdeaData => ({
  id: uid(),
  title: "",
  status: "New idea",
  problem: "",
  businesses: [],
  pointIds: [],
  ideas: "",
  solutions: "",
  questions: "",
  notes: "",
  externalNotes: "",
  researcher: "",
  createdAt: "",
  updatedAt: "",
  version: 0,
});
export function recordText(r: RecordData) {
  return [
    "BUSINESS — " + r.name,
    ...[
      ["Category", r.category],
      ["Locality", r.locality],
      ["Date of visit", r.visitDate],
      ["Researcher", r.researcher],
      ["Products and services", r.fields.products],
      ["Digital presence", r.fields.digital],
      ["Current practices", r.fields.practices],
      ["Notes", r.fields.notes],
      ...r.fields.custom.map((c) => [c.label, c.value]),
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => k + ": " + v),
    ...kinds.flatMap((k) => {
      const p = r.points.filter((x) => x.kind === k);
      return p.length
        ? [
            k + ":",
            ...p.map(
              (x) =>
                "- " +
                x.text +
                " [" +
                x.source +
                "]" +
                (x.tags.length ? " #" + x.tags.join(" #") : ""),
            ),
          ]
        : [];
    }),
  ].join("\n");
}
export const csv = (rows: (string | number)[][]) =>
  rows
    .map((r) =>
      r
        .map((v) => {
          let s = String(v);
          if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replace(/"/g, '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
