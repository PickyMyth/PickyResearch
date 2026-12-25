import {
  csv,
  recordText,
  type Data,
  type RecordData,
  type IdeaData,
} from "./model";
export function download(name: string, data: string, mime = "text/plain") {
  const url = URL.createObjectURL(
    new Blob([data], { type: mime + ";charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const researchText = (records: RecordData[]) =>
  records.map(recordText).join("\n\n" + "—".repeat(18) + "\n\n");
export const ideaText = (ideas: IdeaData[]) =>
  ideas
    .map((i) =>
      [
        i.title,
        "Status: " + i.status,
        "Researcher: " + i.researcher,
        "Problem: " + i.problem,
        "Related businesses: " + i.businesses.join(", "),
        "Related points: " + i.pointIds.join(", "),
        "Ideas: " + i.ideas,
        "Solutions: " + i.solutions,
        "Questions: " + i.questions,
        "Notes: " + i.notes,
        "External summaries: " + i.externalNotes,
      ].join("\n"),
    )
    .join("\n\n");
export const recordsCSV = (records: RecordData[]) =>
  csv([
    [
      "ID",
      "Business name",
      "Category",
      "Locality",
      "Visit date",
      "Researcher",
      "Products/services",
      "Digital presence",
      "Practices",
      "Points (JSON)",
      "Additional notes",
      "Custom fields (JSON)",
      "Created",
      "Modified",
    ],
    ...records.map((r) => [
      r.id,
      r.name,
      r.category,
      r.locality,
      r.visitDate,
      r.researcher,
      r.fields.products,
      r.fields.digital,
      r.fields.practices,
      JSON.stringify(r.points),
      r.fields.notes,
      JSON.stringify(r.fields.custom),
      r.createdAt,
      r.updatedAt,
    ]),
  ]);
export const pointsCSV = (records: RecordData[]) =>
  csv([
    [
      "Business ID",
      "Business",
      "Point ID",
      "Kind",
      "Source",
      "Text",
      "Tags",
      "Position",
    ],
    ...records.flatMap((r) =>
      r.points.map((p, i) => [
        r.id,
        r.name,
        p.id,
        p.kind,
        p.source,
        p.text,
        p.tags.join("; "),
        i,
      ]),
    ),
  ]);
export const ideasCSV = (ideas: IdeaData[]) =>
  csv([
    [
      "ID",
      "Title",
      "Status",
      "Researcher",
      "Problem",
      "Businesses",
      "Points",
      "Ideas",
      "Solutions",
      "Questions",
      "Notes",
      "External summaries",
      "Created",
      "Modified",
    ],
    ...ideas.map((i) => [
      i.id,
      i.title,
      i.status,
      i.researcher,
      i.problem,
      i.businesses.join("; "),
      i.pointIds.join("; "),
      i.ideas,
      i.solutions,
      i.questions,
      i.notes,
      i.externalNotes,
      i.createdAt,
      i.updatedAt,
    ]),
  ]);
export const backup = (data: Data) =>
  JSON.stringify(
    { format: "fieldwork-v1", exportedAt: new Date().toISOString(), ...data },
    null,
    2,
  );
