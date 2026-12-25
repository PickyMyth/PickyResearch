import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const bundled = await build({
  stdin: {
    contents:
      "export * from './src/model'; export * from './src/export'; export * from './worker/validation';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const m = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundled.outputFiles[0].text).toString("base64")
);
test("Model, validation and portable research exports", () => {
  const record = m.newRecord("Test user");
  assert.match(record.visitDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.throws(() => m.validateRecord(record), /Business name/);
  record.name = "Test, café";
  record.points = [
    {
      id: m.uid(),
      kind: "Problem",
      source: "Reported",
      text: "No digital menu",
      tags: ["menu"],
    },
  ];
  const checked = m.validateRecord(record);
  assert.deepEqual(checked.points, record.points);
  assert.match(m.recordText(record), /- No digital menu \[Reported\] #menu/);
  assert.match(m.recordsCSV([record]), /"Test, café"/);
  assert.equal(m.csv([["=FORMULA", 'a"b']]), '"\'=FORMULA","a""b"');
  const data = JSON.parse(m.backup({ records: [record], ideas: [] }));
  assert.equal(data.format, "fieldwork-v1");
  assert.equal(data.records[0].points[0].id, record.points[0].id);
  assert.match(m.pointsCSV([record]), /No digital menu/);
});
