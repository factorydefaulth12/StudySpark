# StudySpark database foundation

This folder contains the first database blueprint for the global curriculum engine.

## Files
- schema.sql: curriculum catalogue tables, indexes and Row Level Security.
- verification.sql: read-only checks to run after applying the schema.

## Important
This is a schema file, not a deployed database. It has not been applied to a Supabase project or tested against a live database. Apply it only to a newly created, dedicated StudySpark Supabase project after reviewing it. Do not use the MUSICALI or Acoulys projects.

The schema contains public curriculum catalogue records only. It does not yet create student profiles, parent links, school accounts, classroom rosters, assignments, progress records or community features. Those need a separate identity and permissions design.

## Security model
- RLS is enabled on every table.
- Public catalogue tables are read-only to anon/authenticated clients.
- Syllabus versions, topics, objectives and citations are visible publicly only after a syllabus version is published or archived.
- Curriculum review records are not granted to client roles.
- Browser code must never contain a Supabase service-role or secret key.
- Table grants and RLS policies are both configured. Policies alone do not revoke existing privileges.

## Applying later
1. Create a separate Supabase project named for StudySpark.
2. Review the SQL and the current Supabase project Data API settings.
3. Run schema.sql in that project's SQL Editor.
4. Run the checks in verification.sql.
5. Add migration history and automated RLS tests before treating this as production-ready.

Do not connect the static explorer to this schema until the project URL and publishable key are configured and the schema has been verified.


## Education authority hierarchy

The education_authorities table supports parent-child authority relationships through parent_authority_id. This allows a national body to have state, province, territory or regional authority records beneath it without flattening them into one national curriculum. Authority records also have an optional authority_code, verification_status and effective-date fields. These fields are metadata only; they do not verify a record automatically.

The starter authority directory in curriculum/authority-directory.json is static planning data and has not been imported into a database. Review the schema and source details before creating records. Keep international programme providers separate from country authorities.

## Syllabus version metadata

The syllabus_versions table includes nullable fields for the qualification-local subject mapping, examination year, official source URL, source document title, publication date and verification status. These fields are not evidence by themselves. Public syllabus content remains gated by publication_status, and only appropriately reviewed versions should be published. The static planning register contains placeholders only and is not imported into the database.

## Topic and objective structure

The curriculum_topics table supports parent-child topic trees, topic codes, topic types, canonical concept keys and difficulty bands. learning_objectives supports objective codes, objective types, difficulty bands, estimated study time and performance criteria. objective_prerequisites stores explicit prerequisite links; curriculum_objective_sources links an objective to citation metadata. Prerequisite cycles must be rejected by the import/review workflow. RLS only exposes prerequisite links when both objectives belong to published or archived syllabus versions, and objective-source links only when the objective's syllabus is published or archived.

## Learning content tables

The content engine uses content_lessons, content_lesson_objectives, content_lesson_sections, content_activities, content_activity_questions and content_lesson_sources. Public read access is conditional on the lesson and its syllabus version both being published or archived, and on the lesson's rights_status being original, open_licence or permission_granted. These tables receive no client write privileges; authoring and approval must happen through a future trusted server-side workflow. The curriculum SQL also normalizes previously malformed RLS statements for objective prerequisite and objective source-link tables.


## Private answer keys

Public content_activity_questions stores prompts and options only. Correct option IDs, model answers and grading explanations are stored separately in content_activity_answer_keys. The answer-key table has RLS enabled, receives no anon/authenticated grants, and has no client-facing read policy. A trusted server-side grading function must check answers and return appropriate feedback without exposing the answer key. Never store answer keys in the public GitHub Pages repository.


## Assessment Engine database blueprint
The additive `assessment-schema.sql` file depends on the curriculum foundation in `schema.sql`. It creates a public, reviewed question bank and assessment catalogue, plus private answer keys, learner attempts, responses and objective mastery records.

Correct answers and rubrics receive no client grants or policies. Learners can read only their own attempt and response records. Attempt creation, attempt-limit enforcement, submission, grading, feedback release and mastery updates must be implemented in a trusted server workflow. The schema deliberately does not grant parent or teacher access; those permissions require verified guardian links, consent rules, school membership and classroom assignment checks.

This blueprint has not been applied to a database and must be reviewed and tested in a dedicated StudySpark Supabase project before use.
