#!/usr/bin/env node
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node curriculum/validate-import.mjs <batch.json>");
  process.exit(2);
}

let batch;
try {
  batch = JSON.parse(fs.readFileSync(file, "utf8"));
} catch (error) {
  console.error("Could not read valid JSON:", error.message);
  process.exit(2);
}

const errors = [];
const add = (path, message) => errors.push(`${path}: ${message}`);
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const validDate = value => typeof value === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const unique = (items, path, key = x => x) => {
  const seen = new Set();
  for (const item of items) {
    const value = key(item);
    if (seen.has(value)) add(path, `duplicate identifier "${value}"`);
    seen.add(value);
  }
};

if (!isObject(batch)) add("$", "must be a JSON object");
else {
  if (batch.schema_version !== "1.0.0") add("$.schema_version", 'must equal "1.0.0"');
  if (!nonEmpty(batch.batch_id)) add("$.batch_id", "is required");
  if (!nonEmpty(batch.prepared_at) || Number.isNaN(Date.parse(batch.prepared_at))) add("$.prepared_at", "must be a valid date-time");
  if (!Array.isArray(batch.records)) add("$.records", "must be an array");
  else {
    const recordIds = [];
    batch.records.forEach((r, i) => {
      const p = `$.records[${i}]`;
      if (!isObject(r)) return add(p, "must be an object");
      if (!/^[a-z0-9][a-z0-9._-]{2,99}$/.test(r.id || "")) add(p+".id", "must be 3–100 lowercase letters, numbers, dots, underscores, or hyphens");
      recordIds.push(r.id);
      for (const field of ["country_name","region","education_system","authority","local_level","qualification","subject"]) {
        if (!nonEmpty(r[field])) add(p+"."+field, "is required");
      }
      if (r.country_code !== null && !/^[A-Z]{2}$/.test(r.country_code || "")) add(p+".country_code", "must be an uppercase two-letter code or null for international programmes");
      if (!["planned","research_required","in_progress","reviewed","published"].includes(r.coverage_status)) add(p+".coverage_status", "has an unsupported status");
      const v = r.syllabus_version;
      if (!isObject(v)) add(p+".syllabus_version", "is required");
      else {
        if (!nonEmpty(v.label)) add(p+".syllabus_version.label", "is required");
        if (!validDate(v.valid_from)) add(p+".syllabus_version.valid_from", "must use YYYY-MM-DD");
        if (v.valid_to !== null && !validDate(v.valid_to)) add(p+".syllabus_version.valid_to", "must be a date or null");
        if (!["draft","in_review","approved","published","archived"].includes(v.status)) add(p+".syllabus_version.status", "has an unsupported status");
        if (validDate(v.valid_from) && validDate(v.valid_to) && v.valid_to < v.valid_from) add(p+".syllabus_version", "valid_to cannot be earlier than valid_from");
      }
      if (!Array.isArray(r.topics)) add(p+".topics", "must be an array");
      else {
        unique(r.topics.filter(isObject), p+".topics", x => x.id);
        r.topics.forEach((t,j) => {
          const tp = p+`.topics[${j}]`;
          if (!isObject(t) || !nonEmpty(t.id) || !nonEmpty(t.title)) add(tp, "requires an id and title");
          if (!Array.isArray(t.learning_objectives) || t.learning_objectives.length < 1) add(tp+".learning_objectives", "must contain at least one objective");
          else {
            unique(t.learning_objectives.filter(isObject), tp+".learning_objectives", x => x.id);
            t.learning_objectives.forEach((o,k) => {
              if (!isObject(o) || !nonEmpty(o.id) || !nonEmpty(o.text) || o.text.trim().length < 8) add(tp+`.learning_objectives[${k}]`, "requires an id and meaningful objective text");
            });
          }
        });
      }
      if (!Array.isArray(r.sources) || r.sources.length < 1) add(p+".sources", "at least one source is required");
      else r.sources.forEach((s,j) => {
        const sp = p+`.sources[${j}]`;
        if (!isObject(s)) return add(sp, "must be an object");
        for (const field of ["title","publisher","rights_note"]) if (!nonEmpty(s[field])) add(sp+"."+field, "is required");
        try {
          const u = new URL(s.url);
          if (u.protocol !== "https:") add(sp+".url", "must use HTTPS");
        } catch { add(sp+".url", "must be a valid HTTPS URL"); }
        if (!validDate(s.accessed_at)) add(sp+".accessed_at", "must use YYYY-MM-DD");
        if (s.document_date !== null && s.document_date !== undefined && !validDate(s.document_date)) add(sp+".document_date", "must use YYYY-MM-DD or null");
        if (nonEmpty(s.rights_note) && s.rights_note.trim().length < 10) add(sp+".rights_note", "please explain the source's usage rights in more detail");
      });
    });
    unique(recordIds.filter(Boolean), "$.records", x => x);
  }
}

if (errors.length) {
  console.error(`Validation failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(" - " + error);
  process.exit(1);
}
console.log(`Structure check passed for ${batch.records.length} record(s). This is not an accuracy, authority, or copyright approval.`);
