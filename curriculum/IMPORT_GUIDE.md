# Curriculum Import Guide

This workflow prepares curriculum data for review. It does **not** publish records, write to Supabase, or make a record official.

## Files
- `import.schema.json`: machine-readable structure for an import batch.
- `import-template.json`: empty batch starter.
- `validate-import.mjs`: dependency-free local validator.

## Required workflow
1. Obtain a current source from the responsible ministry, curriculum authority, examination board, or programme owner.
2. Create one record for each country/jurisdiction + education system + local level + qualification + subject + syllabus version.
3. Preserve the local name of the grade/year/stage. Do not replace it with EQ_G8–EQ_G13.
4. Add topic titles and original, concise learning-objective wording. Do not copy large sections of copyrighted syllabus documents.
5. Add at least one source with publisher, URL, access date, document date when available, and a rights note.
6. Run the validator locally: `node curriculum/validate-import.mjs curriculum/import-template.json`.
7. Resolve every error. A successful validation means only that the structure is acceptable, not that the curriculum is accurate.
8. Submit the batch for human review. A reviewer checks authority, version dates, scope, source reliability, subject mapping, and rights.
9. Only an authorised reviewer can approve publication through a future authenticated admin workflow.

## Status meanings
- `planned`: listed as a future coverage target; no verified syllabus content.
- `research_required`: information exists but authoritative evidence is missing or incomplete.
- `in_progress`: source collection or content preparation is underway.
- `reviewed`: checked by a reviewer but not necessarily published.
- `published`: approved and available to students.

A syllabus version has its own lifecycle: `draft` → `in_review` → `approved` → `published` → `archived`. Archived versions remain useful for historical student records.

## Important rules
- International programmes use `country_code: null` and a clear international authority.
- Use ISO 3166-1 alpha-2 country codes where applicable.
- Never infer an official grade equivalence from a student's age.
- EQ_G8–EQ_G13 are internal discovery bands only.
- Never mark a record published merely because a source URL exists.
- Do not add student names, emails, grades, parent details, or other personal data to curriculum import files.
- Do not put API keys, passwords, or service-role secrets in this repository.
- This is a preparation and validation workflow only. Live database import requires a dedicated StudySpark backend, authenticated reviewer roles, and server-side validation.

## Validation
The script checks required fields, allowed statuses, identifiers, dates, source URLs, source rights notes, and duplicate record/topic/objective IDs. It does not verify that a source is official, current, legally reusable, or factually correct. Human review remains mandatory.


## Nested topic and objective imports
Topics may contain child topics, allowing strands, units, topics and subtopics to be represented as a tree. Each topic can carry a topic type, sequence number and canonical concept IDs. Learning objectives may include an objective type, cognitive level, difficulty band, sequence number, prerequisite IDs and source-reference IDs. Optional source IDs let an objective cite a specific source in the same import record.

The validator checks duplicate topic/objective IDs across the full nested record, confirms prerequisite references exist within that syllabus record, rejects circular prerequisite chains, and checks that objective source references point to declared sources. A topic must contain at least one objective or at least one child topic. These structural checks do not certify the correctness of the learning content.


## Learning content authoring and validation
Use `learning-content-library.json` with `learning-content.schema.json` as the content format. Each lesson must reference verified objective IDs and a syllabus subject record, include a structured set of sections, and carry source metadata with rights notes. Lessons intended for publication need reviewed rights status and a non-empty review note.

Run:
```sh
node curriculum/validate-learning-content.mjs
```

The validator checks references to existing verified objectives, lesson structure, unique identifiers, source declarations, HTTPS citations, and answer-option references. It is a structural check only. Human review must still assess accuracy, age suitability, accessibility and legal rights.


**Answer-key security:** Public learning-content records contain prompts and options only. Correct options, model answers and grading explanations belong in the private content_activity_answer_keys database table. Never commit answer keys to the public GitHub Pages repository. A trusted server-side grading workflow is required before answer keys can be used in live assessments.
