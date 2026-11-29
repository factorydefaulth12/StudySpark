# StudySpark Global Curriculum Engine
**Status:** Architecture v1.0 • foundation only • not a verified global curriculum database

## Product scope
StudySpark serves learners aged **13–19**, targeting internal navigation bands **EQ_G8–EQ_G13**. Local grade/year/class names, chronological age, qualifications and internal bands are distinct fields. The EQ labels are product navigation aids only, never official equivalencies. Grade 13 is not a universal school level.

## Core architecture
Keep three bounded domains separate:
1. **Curriculum Engine:** what a learner is expected to learn, by jurisdiction, education system, authority, programme, qualification, syllabus version, subject, topic, subtopic and learning objective.
2. **Learning Engine:** explanations, lesson plans, examples, practice, assessments and feedback.
3. **Academic Records Engine:** learner selections, attempts, progress, mastery and completion history.

School/classroom and community features are separate domains that consume carefully permissioned curriculum and progress data.

## Curriculum hierarchy
Country or international programme → education system → jurisdiction/authority → local academic level → qualification/pathway → syllabus version → subject → topic → subtopic → learning objective.

A country may contain multiple authorities and pathways. International programmes are not countries. A shared concept may be reused across curricula, but each syllabus mapping retains its own objective, source and version.

## Minimum records
- countries: ISO code, official display name, status
- education_systems: country or international scope, name, description
- authorities: jurisdiction, authority type, official domain
- academic_levels: local name, sequence, age guidance (not hard age gates)
- qualifications: awarding body, level, pathway, active dates
- subjects: canonical concept ID, local title, language
- syllabus_versions: qualification, subject, code, version label, effective dates, status
- topics: syllabus version, parent topic, title, sequence
- learning_objectives: topic, objective text, cognitive level, sequence
- sources: publisher, official URL, publication date, access date, licence/usage notes
- verification_records: reviewer, evidence, decision, date, audit trail
- learner_curricula: user, selected pathways, local level, selected subjects
- progress_records: learner, objective, status, attempts, mastery evidence, timestamps

## Data quality and publication
Lifecycle: Draft → In review → Approved → Published → Archived.
A syllabus is not publishable as verified without a source record, authority/publisher, document or URL, version/effective date where available, reviewer and review date. Keep the previous version so historical progress is not silently reinterpreted. Record uncertainty explicitly.

Coverage statuses: Not started; Planned; Research required; In collection; In review; Verified/published; Archived/superseded.
Do not show a country as fully covered just because it has a directory entry. Track coverage by jurisdiction × qualification × subject × syllabus version.

## Cross-curriculum mapping
Map learning objectives and concepts, not just topic-name strings. Store mapping type (exact, partial, prerequisite, related), confidence, reviewer, evidence and version references. Do not imply two curricula are equivalent because their titles look similar.

## Onboarding and eligibility
Collect only what is needed: age band/date-of-birth handling compliant with local law, country, jurisdiction, school system, local grade/year, qualification/pathway and chosen subjects. Under-13 users are ineligible. The 13–14 parental-consent/linked-parent flow and independent 15–19 registration rule are product requirements subject to jurisdiction-specific legal review. Avoid collecting exact birth dates unless needed; store the minimum age evidence possible.

## Roles and access boundaries
- Student: own profile, learning activity and own progress.
- Parent/guardian: only explicitly linked learner records and permitted progress summaries.
- School administrator: verified school workspace and school-level roster controls.
- Teacher: only assigned classrooms and enrolled learners.
- Curriculum editor/reviewer: content workflow permissions, not general access to private learner data.
- Platform administrator: audited, least-privilege access.

Parents must not automatically see unrelated private student communications. Schools must not see students outside their authorised school/class. Students must never see another learner's private progress.

## Community separation and safety
National, continental and global communities are not part of the curriculum database. Build them only after authentication, age-appropriate moderation, reporting/blocking, anti-harassment controls, privacy defaults and escalation processes exist. Do not expose email addresses, exact birth dates, school rosters or private progress to other students.

## Technical implementation notes
- Keep the public curriculum catalogue read-only for unauthenticated visitors.
- Store source documents and metadata separately; check licensing before reproducing syllabus text.
- Use stable IDs, foreign keys, uniqueness constraints and audit timestamps.
- Keep credentials and service-role secrets out of this public repository.
- Use a dedicated StudySpark backend project. Do not reuse the MUSICALI or Acoulys database.
- Apply row-level security to every learner-linked table before enabling real accounts.
- Seed only clearly labelled sample/planning records until each official source is reviewed.

## Current foundation preview
The catalog.json file contains a small set of example systems to prove the data shape. Every record is deliberately marked planned or research required. It is not an exhaustive list of countries, nor a claim that the listed subjects or syllabus details have been verified.

## Next implementation sequence
1. Country and jurisdiction directory with ISO identifiers.
2. Authority and education-system registry.
3. Local levels and non-authoritative EQ navigation mapping.
4. Qualification and awarding-body registry.
5. Subject catalogue and syllabus-version records.
6. Topic trees and learning objectives.
7. Source ingestion, verification and audit workflow.
8. Learner curriculum selection and private progress.
9. Teacher/classroom assignments and parent links.
10. Moderated national, continental and global communities.

## Curriculum import preparation

Use [IMPORT_GUIDE.md](./IMPORT_GUIDE.md) for the source, rights, validation and human-review workflow. Start with [import-template.json](./import-template.json), follow [import.schema.json](./import.schema.json), and run the local structural check with `node curriculum/validate-import.mjs path/to/your-batch.json`. A passing check is not factual verification or publication approval.

## Curriculum comparison preview

The Global Curriculum Explorer includes a directory-level comparison of two listed systems. It reports exact subject-name overlaps and differences, plus each entry's listed qualification and local-level description. It does not claim syllabus equivalence. Similar or differently named subjects may cover overlapping concepts, and that cannot be established from directory labels alone. Objective-level comparison is a later phase requiring imported, versioned, source-backed learning objectives and human-reviewed mappings (exact, partial, prerequisite, or related).


## Global subject taxonomy

The [subject-taxonomy.json](./subject-taxonomy.json) file provides a curriculum-neutral starter vocabulary organised into broad subject families and example concepts. It is intentionally not an exhaustive inventory of every subject worldwide. The companion [subject-taxonomy.schema.json](./subject-taxonomy.schema.json) describes its data shape.

The Global Curriculum Explorer reads this JSON file to power its searchable Subject Explorer. Canonical concepts are not the same thing as local school subject names: a local subject may map to several concepts, and a concept may appear under different local titles. Add a country, authority, qualification, grade or syllabus mapping only when a specific source and syllabus version support it. The current taxonomy contains no verified country-to-subject mappings.

When extending the taxonomy, use stable lowercase IDs, avoid duplicate concepts, document meaningful scope changes, and preserve the distinction between a broad subject family and a specific curriculum offering.


## Country and authority directory

The [authority-directory.json](./authority-directory.json) file is a starter set of country and education-authority profiles, with a companion [JSON schema](./authority-directory.schema.json). It is intentionally not a complete list of countries or authorities. The initial profiles demonstrate how one country can have multiple bodies with different roles, and how international programme providers must remain separate from countries.

The Global Curriculum Explorer reads this file to power its searchable authority directory. All entries are marked research required. Official websites are starting points for source collection, not proof that a mandate, jurisdiction, or syllabus mapping has been verified. Add subnational authorities as separate records where education is decentralised. Never infer that a national body controls every local curriculum.


## Qualification and examination directory

The [qualification-directory.json](./qualification-directory.json) file and its [JSON schema](./qualification-directory.schema.json) provide a starter register of school-leaving qualifications, examinations, programmes and vocational pathways. It deliberately distinguishes record types and keeps country, jurisdiction, education-system, awarding-body and responsible-authority references separate. International programmes are not treated as countries.

The explorer reads this file in the Qualification and Examination Directory section. Records are research required, not verified claims about current eligibility or syllabus coverage. In particular, reforms and transition cohorts (including Kenya and Singapore), decentralised systems, and state-specific pathways must be checked against dated official publications. EQ_G8–EQ_G13 labels are internal navigation tags only.


## Subject-to-qualification mapping engine

The [subject-qualification-map.json](./subject-qualification-map.json) file and its [JSON schema](./subject-qualification-map.schema.json) connect candidate local subject titles to canonical concepts in [subject-taxonomy.json](./subject-taxonomy.json), grouped by qualification IDs in [qualification-directory.json](./qualification-directory.json). The explorer supports qualification filtering and subject/concept search.

All starter rows are research required and marked as lacking an attached official syllabus. They are discovery candidates, not confirmed subject offerings. Before verification, attach the exact official syllabus/specification, subject code, examination session or effective dates, rights/licensing review, and reviewer evidence. A local subject may map to multiple canonical concepts; the database stores one row per concept so those relationships remain queryable.


## Syllabus Version Engine
- `syllabus-version-register.json` is a planning register derived from the 86 candidate subject mappings across 11 qualification groups.
- `syllabus-version.schema.json` defines the register shape.
- All 86 subject rows are placeholders. Syllabus code, version label, examination year, effective dates, document title and publication date are deliberately null until an official, dated source is attached.
- The explorer displays missing evidence as "Not yet verified". It does not invent topic lists or learning objectives.
- The existing `syllabus_versions`, `curriculum_topics`, `learning_objectives` and `curriculum_sources` tables provide the normalized database structure. The schema adds nullable source/version evidence fields and an optional link to the qualification-local subject mapping.
- A version must be reviewed against the exact qualification, subject, examination session and document. Historical versions should remain distinct so earlier learner progress is not silently reinterpreted.


## Topic and Learning Objective Engine
- `topic-objective-catalog.json` is an intentionally empty structured catalogue. It is not populated with invented or generic syllabus content.
- `topic-objective.schema.json` defines syllabus-linked topic trees and objective metadata.
- Topic hierarchy supports strands, units, topics and subtopics. Learning objectives carry an objective type, cognitive level, difficulty band, sequence, prerequisite IDs and source-reference IDs.
- The SQL foundation extends topics and objectives with codes and learning metadata, adds objective prerequisite relationships and links objective records to citation records.
- Prerequisite relationships must be checked for circular dependencies before publication. A prerequisite should not silently cross unrelated qualification pathways.
- Public reads remain limited to records attached to published or archived syllabus versions. Review workflow and private editorial notes are not exposed.
- Import only content supported by the relevant syllabus version and permitted source use. Summarise objectives in original wording when the source's copyright terms do not allow reproduction.


## Learning Content Engine
- `learning-content-library.json` is an intentionally empty content library template; `learning-content.schema.json` defines lessons, sections, activities and question records.
- Lessons must link to one or more approved learning objectives and a specific syllabus version. Content records include content type, language, estimated time, difficulty, review state and source references.
- Lesson sections support goals, explanations, worked examples, key ideas, misconceptions, guided steps, reflection and summaries.
- Activities support short answers, multiple choice, matching, ordering, numeric responses, reflection, research and project tasks.
- Accessibility metadata covers image alternatives, media transcripts and instructions that do not rely on colour alone.
- SQL adds lessons, objective links, sections, activities, questions and source links. Public read policies require both a published/archived syllabus and published/archived lesson with original or properly licensed rights status.
- No client write privileges are granted. Content authoring and approval require a future authenticated, server-side editorial workflow.
- Do not republish restricted textbook, examination-board or syllabus text. Write original explanations and examples, cite sources, and retain rights evidence.


## Assessment Engine
- `assessment-library.json` is an intentionally empty public catalogue template; `assessment-library.schema.json` defines question and assessment records.
- Question records link to a specific syllabus subject version and verified learning objectives. Assessment definitions group reviewed questions and describe duration, attempt limits, question order and assessment type.
- Public catalogue records contain prompts and options only. Never add correct answers, accepted responses, answer explanations or marking rubrics to public JSON or GitHub Pages.
- Extended responses, research tasks and projects require teacher or qualified human review. Do not claim automated marking unless a separately validated grading method exists.
- Run `node curriculum/validate-assessments.mjs` to check catalogue structure, syllabus references, objective links, source citations and publication gates.
- The Assessment Studio currently displays an honest empty state. It is not a live quiz system and does not store student attempts.
