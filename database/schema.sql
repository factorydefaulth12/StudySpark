-- StudySpark curriculum catalogue schema. Apply only to a dedicated StudySpark Supabase project.
-- This creates curriculum data only. It does not create learner, parent, school or community records.
create extension if not exists pgcrypto;

create table if not exists public.countries (
 id uuid primary key default gen_random_uuid(),
 iso_3166_1_alpha2 char(2) not null unique check (iso_3166_1_alpha2 = upper(iso_3166_1_alpha2)),
 iso_3166_1_alpha3 char(3) not null unique check (iso_3166_1_alpha3 = upper(iso_3166_1_alpha3)),
 name text not null, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.education_authorities (
 id uuid primary key default gen_random_uuid(),
 country_id uuid references public.countries(id) on delete restrict,
 name text not null, jurisdiction_name text,
 authority_type text not null check (authority_type in ('national','state','province','territory','regional','international','awarding_body','other')),
 official_website text, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Authority hierarchy and review metadata. Safe to run against the original foundation schema.
alter table public.education_authorities
 add column if not exists parent_authority_id uuid references public.education_authorities(id) on delete restrict,
 add column if not exists authority_code text,
 add column if not exists verification_status text not null default 'research_required',
 add column if not exists effective_from date,
 add column if not exists effective_to date;
create index if not exists education_authorities_parent_idx on public.education_authorities(parent_authority_id);
create index if not exists education_authorities_verification_idx on public.education_authorities(verification_status);

create table if not exists public.education_systems (
 id uuid primary key default gen_random_uuid(),
 country_id uuid references public.countries(id) on delete restrict,
 authority_id uuid references public.education_authorities(id) on delete restrict,
 name text not null, description text,
 scope text not null default 'national' check (scope in ('national','subnational','international')),
 coverage_status text not null default 'planned' check (coverage_status in ('not_started','planned','research_required','in_collection','in_review','verified','archived')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (scope = 'international' or country_id is not null)
);
create table if not exists public.academic_levels (
 id uuid primary key default gen_random_uuid(),
 education_system_id uuid not null references public.education_systems(id) on delete cascade,
 local_name text not null, local_code text, sequence_number integer,
 typical_age_min smallint, typical_age_max smallint,
 internal_band text check (internal_band is null or internal_band in ('EQ_G8','EQ_G9','EQ_G10','EQ_G11','EQ_G12','EQ_G13')),
 age_guidance_note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check ((typical_age_min is null and typical_age_max is null) or (typical_age_min between 5 and 25 and typical_age_max between 5 and 25 and typical_age_min <= typical_age_max)),
 unique (education_system_id, local_name)
);
create table if not exists public.awarding_bodies (
 id uuid primary key default gen_random_uuid(),
 country_id uuid references public.countries(id) on delete restrict,
 name text not null, abbreviation text, official_website text,
 is_international boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.qualifications (
 id uuid primary key default gen_random_uuid(),
 education_system_id uuid references public.education_systems(id) on delete restrict,
 awarding_body_id uuid references public.awarding_bodies(id) on delete restrict,
 name text not null, abbreviation text,
 qualification_type text not null default 'school' check (qualification_type in ('school','vocational','international','exam_pathway','other')),
 description text,
 coverage_status text not null default 'planned' check (coverage_status in ('not_started','planned','research_required','in_collection','in_review','verified','archived')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Qualification metadata and pathway relationships. Idempotent additions to the foundation schema.
alter table public.qualifications
 add column if not exists scope text not null default 'national' check (scope in ('national','subnational','international')),
 add column if not exists jurisdiction_name text,
 add column if not exists official_website text,
 add column if not exists verification_status text not null default 'research_required' check (verification_status in ('research_required','in_review','verified','archived')),
 add column if not exists local_stage_description text,
 add column if not exists relationship_note text;
create index if not exists qualifications_scope_idx on public.qualifications(scope);
create index if not exists qualifications_verification_idx on public.qualifications(verification_status);

create table if not exists public.subjects (
 id uuid primary key default gen_random_uuid(), canonical_key text not null unique,
 canonical_name text not null, description text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Connect qualification-local subject titles to canonical subject concepts.
-- Insert one row per canonical concept; preserve source and review status.
create table if not exists public.qualification_subject_mappings (
 id uuid primary key default gen_random_uuid(),
 qualification_id uuid not null references public.qualifications(id) on delete cascade,
 subject_id uuid not null references public.subjects(id) on delete restrict,
 local_subject_name text not null,
 syllabus_code text,
 syllabus_version_label text,
 academic_year text,
 source_url text,
 mapping_status text not null default 'research_required' check (mapping_status in ('research_required','in_review','verified','archived')),
 effective_from date,
 effective_to date,
 reviewer_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (effective_to is null or effective_from is null or effective_to >= effective_from),
 unique (qualification_id, subject_id, local_subject_name, syllabus_version_label)
);
create index if not exists qualification_subject_mappings_qualification_idx on public.qualification_subject_mappings(qualification_id);
create index if not exists qualification_subject_mappings_subject_idx on public.qualification_subject_mappings(subject_id);
create index if not exists qualification_subject_mappings_status_idx on public.qualification_subject_mappings(mapping_status);

create table if not exists public.syllabus_versions (
 id uuid primary key default gen_random_uuid(),
 qualification_id uuid not null references public.qualifications(id) on delete cascade,
 subject_id uuid not null references public.subjects(id) on delete restrict,
 local_subject_name text, syllabus_code text, version_label text not null, academic_year text,
 effective_from date, effective_to date,
 publication_status text not null default 'draft' check (publication_status in ('draft','in_review','approved','published','archived')),
 coverage_status text not null default 'planned' check (coverage_status in ('not_started','planned','research_required','in_collection','in_review','verified','archived')),
 language_code text not null default 'en', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (effective_to is null or effective_from is null or effective_to >= effective_from),
 unique (qualification_id, subject_id, version_label)
);

-- Syllabus version evidence fields. These are nullable until official documents are checked.
alter table public.syllabus_versions
 add column if not exists qualification_subject_mapping_id uuid references public.qualification_subject_mappings(id) on delete set null,
 add column if not exists examination_year integer check (examination_year is null or examination_year between 2000 and 2100),
 add column if not exists source_document_title text,
 add column if not exists source_publication_date date,
 add column if not exists official_source_url text,
 add column if not exists verification_status text not null default 'research_required'
   check (verification_status in ('research_required','in_review','verified','archived'));
create index if not exists syllabus_mapping_link_idx on public.syllabus_versions(qualification_subject_mapping_id);
create index if not exists syllabus_verification_idx on public.syllabus_versions(verification_status);

create table if not exists public.curriculum_topics (
 id uuid primary key default gen_random_uuid(),
 syllabus_version_id uuid not null references public.syllabus_versions(id) on delete cascade,
 parent_topic_id uuid references public.curriculum_topics(id) on delete cascade,
 title text not null, description text, sequence_number integer,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check (parent_topic_id is null or parent_topic_id <> id)
);
create table if not exists public.learning_objectives (
 id uuid primary key default gen_random_uuid(),
 topic_id uuid not null references public.curriculum_topics(id) on delete cascade,
 objective_text text not null, cognitive_level text, sequence_number integer,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Public citation metadata only. Do not upload or republish copyrighted syllabus text without permission.
create table if not exists public.curriculum_sources (
 id uuid primary key default gen_random_uuid(),
 syllabus_version_id uuid not null references public.syllabus_versions(id) on delete cascade,
 publisher text not null, title text not null, source_url text, publication_date date,
 accessed_at timestamptz not null default now(),
 licence_status text not null default 'review_required' check (licence_status in ('open','permission_required','restricted','review_required','unknown')),
 citation_note text, created_at timestamptz not null default now()
);
-- Internal workflow records. Client roles receive no grants or policies.
create table if not exists public.curriculum_reviews (
 id uuid primary key default gen_random_uuid(),
 syllabus_version_id uuid not null references public.syllabus_versions(id) on delete cascade,
 review_status text not null check (review_status in ('submitted','in_review','approved','rejected','needs_changes')),
 reviewer_reference text, evidence_note text, reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.curriculum_concept_mappings (
 id uuid primary key default gen_random_uuid(),
 source_objective_id uuid not null references public.learning_objectives(id) on delete cascade,
 target_objective_id uuid not null references public.learning_objectives(id) on delete cascade,
 mapping_type text not null check (mapping_type in ('exact','partial','prerequisite','related')),
 confidence numeric(4,3) check (confidence between 0 and 1),
 evidence_note text, reviewed_at timestamptz, created_at timestamptz not null default now(),
 check (source_objective_id <> target_objective_id),
 unique (source_objective_id, target_objective_id, mapping_type)
);


-- Topic and objective metadata for a structured, reviewable learning map.
alter table public.curriculum_topics
 add column if not exists topic_code text,
 add column if not exists topic_type text not null default 'topic'
   check (topic_type in ('topic','subtopic','unit','strand')),
 add column if not exists canonical_concept_keys text[] not null default '{}',
 add column if not exists difficulty_band text not null default 'not_set'
   check (difficulty_band in ('introductory','developing','proficient','advanced','not_set'));
alter table public.learning_objectives
 add column if not exists objective_code text,
 add column if not exists objective_type text not null default 'other'
   check (objective_type in ('knowledge','skill','understanding','application','investigation','other')),
 add column if not exists difficulty_band text not null default 'not_set'
   check (difficulty_band in ('introductory','developing','proficient','advanced','not_set')),
 add column if not exists estimated_minutes integer
   check (estimated_minutes is null or estimated_minutes between 1 and 1440),
 add column if not exists performance_criteria text;
create index if not exists curriculum_topics_code_idx on public.curriculum_topics(syllabus_version_id, topic_code);
create index if not exists learning_objectives_code_idx on public.learning_objectives(topic_id, objective_code);

-- Explicit objective dependencies. Application-level validation must prevent cycles.
create table if not exists public.objective_prerequisites (
 objective_id uuid not null references public.learning_objectives(id) on delete cascade,
 prerequisite_objective_id uuid not null references public.learning_objectives(id) on delete cascade,
 relationship_note text,
 created_at timestamptz not null default now(),
 primary key (objective_id, prerequisite_objective_id),
 check (objective_id <> prerequisite_objective_id)
);
create index if not exists objective_prerequisites_reverse_idx on public.objective_prerequisites(prerequisite_objective_id);

-- Attach one or more source citations to a specific learning objective.
create table if not exists public.curriculum_objective_sources (
 objective_id uuid not null references public.learning_objectives(id) on delete cascade,
 source_id uuid not null references public.curriculum_sources(id) on delete cascade,
 locator text,
 citation_note text,
 primary key (objective_id, source_id)
);
create index if not exists curriculum_objective_sources_source_idx on public.curriculum_objective_sources(source_id);



-- Learning content: original or licensed teaching materials linked to approved objectives.
create table if not exists public.content_lessons (
 id uuid primary key default gen_random_uuid(),
 syllabus_version_id uuid not null references public.syllabus_versions(id) on delete cascade,
 title text not null,
 summary text,
 content_type text not null check (content_type in ('lesson','worked_example','guided_practice','independent_practice','revision_summary','investigation','project')),
 language_code text not null,
 estimated_minutes integer check (estimated_minutes between 1 and 240),
 difficulty_band text not null default 'not_set' check (difficulty_band in ('introductory','developing','proficient','advanced','not_set')),
 publication_status text not null default 'draft' check (publication_status in ('draft','in_review','approved','published','archived')),
 rights_status text not null default 'review_required' check (rights_status in ('original','open_licence','permission_granted','review_required','restricted')),
 author_reference text,
 reviewer_reference text,
 reviewed_at timestamptz,
 published_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (publication_status not in ('published','archived') or rights_status in ('original','open_licence','permission_granted'))
);
create table if not exists public.content_lesson_objectives (
 lesson_id uuid not null references public.content_lessons(id) on delete cascade,
 objective_id uuid not null references public.learning_objectives(id) on delete restrict,
 primary key (lesson_id, objective_id)
);
create table if not exists public.content_lesson_sections (
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.content_lessons(id) on delete cascade,
 section_type text not null check (section_type in ('learning_goal','explanation','worked_example','key_idea','misconception','guided_step','reflection','summary')),
 heading text not null,
 body text not null,
 sequence_number integer not null default 0 check (sequence_number >= 0),
 media_alternative_text text,
 created_at timestamptz not null default now()
);
create table if not exists public.content_activities (
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.content_lessons(id) on delete cascade,
 activity_type text not null check (activity_type in ('short_answer','multiple_choice','matching','ordering','numeric_response','reflection','research_task','project_task')),
 prompt text not null,
 sequence_number integer not null default 0 check (sequence_number >= 0),
 estimated_minutes integer check (estimated_minutes between 1 and 120),
 response_guidance text,
 created_at timestamptz not null default now()
);
create table if not exists public.content_activity_questions (
 id uuid primary key default gen_random_uuid(),
 activity_id uuid not null references public.content_activities(id) on delete cascade,
 prompt text not null,
 options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
 sequence_number integer not null default 0 check (sequence_number >= 0),
 created_at timestamptz not null default now()
);
-- Answer keys are private. Never expose correct answers through the public content API.
create table if not exists public.content_activity_answer_keys (
 question_id uuid primary key references public.content_activity_questions(id) on delete cascade,
 correct_option_ids text[] not null default '{}',
 answer_text text,
 explanation text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.content_lesson_sources (
 lesson_id uuid not null references public.content_lessons(id) on delete cascade,
 source_id uuid not null references public.curriculum_sources(id) on delete restrict,
 locator text,
 citation_note text,
 primary key (lesson_id, source_id)
);
create index if not exists content_lessons_syllabus_idx on public.content_lessons(syllabus_version_id, publication_status);
create index if not exists content_lesson_objectives_objective_idx on public.content_lesson_objectives(objective_id);
create index if not exists content_sections_order_idx on public.content_lesson_sections(lesson_id, sequence_number);
create index if not exists content_activities_order_idx on public.content_activities(lesson_id, sequence_number);
create index if not exists content_questions_order_idx on public.content_activity_questions(activity_id, sequence_number);

create index if not exists education_authorities_country_idx on public.education_authorities(country_id);
create index if not exists education_systems_country_idx on public.education_systems(country_id);
create index if not exists education_systems_authority_idx on public.education_systems(authority_id);
create index if not exists academic_levels_system_idx on public.academic_levels(education_system_id, sequence_number);
create index if not exists qualifications_system_idx on public.qualifications(education_system_id);
create index if not exists qualifications_awarding_body_idx on public.qualifications(awarding_body_id);
create index if not exists syllabus_qualification_idx on public.syllabus_versions(qualification_id);
create index if not exists syllabus_subject_idx on public.syllabus_versions(subject_id);
create index if not exists syllabus_publication_idx on public.syllabus_versions(publication_status, coverage_status);
create index if not exists topics_syllabus_idx on public.curriculum_topics(syllabus_version_id, sequence_number);
create index if not exists topics_parent_idx on public.curriculum_topics(parent_topic_id);
create index if not exists objectives_topic_idx on public.learning_objectives(topic_id, sequence_number);
create index if not exists sources_syllabus_idx on public.curriculum_sources(syllabus_version_id);
create index if not exists reviews_syllabus_idx on public.curriculum_reviews(syllabus_version_id, created_at desc);
create index if not exists concept_mappings_source_idx on public.curriculum_concept_mappings(source_objective_id);
create index if not exists concept_mappings_target_idx on public.curriculum_concept_mappings(target_objective_id);

alter table public.qualification_subject_mappings enable row level security;
alter table public.countries enable row level security;
alter table public.education_authorities enable row level security;
alter table public.education_systems enable row level security;
alter table public.academic_levels enable row level security;
alter table public.awarding_bodies enable row level security;
alter table public.qualifications enable row level security;
alter table public.subjects enable row level security;
alter table public.syllabus_versions enable row level security;
alter table public.curriculum_topics enable row level security;
alter table public.learning_objectives enable row level security;
alter table public.curriculum_sources enable row level security;
alter table public.curriculum_reviews enable row level security;
alter table public.curriculum_concept_mappings enable row level security;
alter table public.objective_prerequisites enable row level security;
alter table public.curriculum_objective_sources enable row level security;


alter table public.content_lessons enable row level security;
alter table public.content_lesson_objectives enable row level security;
alter table public.content_lesson_sections enable row level security;
alter table public.content_activities enable row level security;
alter table public.content_activity_questions enable row level security;
alter table public.content_activity_answer_keys enable row level security;
alter table public.content_lesson_sources enable row level security;

revoke all on table public.countries, public.education_authorities, public.education_systems,
 public.academic_levels, public.awarding_bodies, public.qualifications, public.subjects,
 public.syllabus_versions, public.curriculum_topics, public.learning_objectives,
 public.curriculum_sources, public.curriculum_reviews, public.curriculum_concept_mappings,
 public.qualification_subject_mappings, public.objective_prerequisites,
 public.curriculum_objective_sources, public.content_lessons, public.content_lesson_objectives, public.content_lesson_sections, public.content_activities, public.content_activity_questions, public.content_lesson_sources, public.content_activity_answer_keys
from anon, authenticated;

grant select on table public.countries, public.education_authorities, public.education_systems,
 public.academic_levels, public.awarding_bodies, public.qualifications, public.subjects,
 public.syllabus_versions, public.curriculum_topics, public.learning_objectives,
 public.curriculum_sources, public.curriculum_concept_mappings,
 public.qualification_subject_mappings, public.objective_prerequisites,
 public.curriculum_objective_sources, public.content_lessons, public.content_lesson_objectives, public.content_lesson_sections, public.content_activities, public.content_activity_questions, public.content_lesson_sources to anon, authenticated;

create policy "Public read verified qualification subject mappings" on public.qualification_subject_mappings for select to anon, authenticated using (mapping_status = 'verified');
create policy "Public read countries" on public.countries for select to anon, authenticated using (true);
create policy "Public read education authorities" on public.education_authorities for select to anon, authenticated using (true);
create policy "Public read education systems" on public.education_systems for select to anon, authenticated using (true);
create policy "Public read academic levels" on public.academic_levels for select to anon, authenticated using (true);
create policy "Public read awarding bodies" on public.awarding_bodies for select to anon, authenticated using (true);
create policy "Public read qualifications" on public.qualifications for select to anon, authenticated using (true);
create policy "Public read subjects" on public.subjects for select to anon, authenticated using (true);
create policy "Public read syllabus versions" on public.syllabus_versions for select to anon, authenticated using (publication_status in ('published','archived'));
create policy "Public read curriculum topics" on public.curriculum_topics for select to anon, authenticated using (
 exists (select 1 from public.syllabus_versions sv where sv.id = syllabus_version_id and sv.publication_status in ('published','archived'))
);
create policy "Public read learning objectives" on public.learning_objectives for select to anon, authenticated using (
 exists (select 1 from public.curriculum_topics t join public.syllabus_versions sv on sv.id = t.syllabus_version_id
 where t.id = topic_id and sv.publication_status in ('published','archived'))
);
create policy "Public read source citations" on public.curriculum_sources for select to anon, authenticated using (
 exists (select 1 from public.syllabus_versions sv where sv.id = syllabus_version_id and sv.publication_status in ('published','archived'))
);
create policy "Public read reviewed concept mappings" on public.curriculum_concept_mappings for select to anon, authenticated using (reviewed_at is not null);
-- curriculum_reviews intentionally has no client grants and no client policies.

create policy "Public read objective prerequisites" on public.objective_prerequisites for select to anon, authenticated using (
 exists (select 1 from public.learning_objectives lo join public.curriculum_topics t on t.id = lo.topic_id
 join public.syllabus_versions sv on sv.id = t.syllabus_version_id
 where lo.id = objective_id and sv.publication_status in ('published','archived'))
 and exists (select 1 from public.learning_objectives pre join public.curriculum_topics pt on pt.id = pre.topic_id
 join public.syllabus_versions psv on psv.id = pt.syllabus_version_id
 where pre.id = prerequisite_objective_id and psv.publication_status in ('published','archived'))
);
create policy "Public read objective source links" on public.curriculum_objective_sources for select to anon, authenticated using (
 exists (select 1 from public.learning_objectives lo join public.curriculum_topics t on t.id = lo.topic_id
 join public.syllabus_versions sv on sv.id = t.syllabus_version_id
 where lo.id = objective_id and sv.publication_status in ('published','archived'))
);


create policy "Public read published lessons" on public.content_lessons for select to anon, authenticated using (
 publication_status in ('published','archived')
 and rights_status in ('original','open_licence','permission_granted')
 and exists (select 1 from public.syllabus_versions sv where sv.id = syllabus_version_id and sv.publication_status in ('published','archived'))
);
create policy "Public read lesson objective links" on public.content_lesson_objectives for select to anon, authenticated using (
 exists (select 1 from public.content_lessons l join public.syllabus_versions sv on sv.id = l.syllabus_version_id
 where l.id = lesson_id and l.publication_status in ('published','archived') and l.rights_status in ('original','open_licence','permission_granted') and sv.publication_status in ('published','archived'))
);
create policy "Public read lesson sections" on public.content_lesson_sections for select to anon, authenticated using (
 exists (select 1 from public.content_lessons l join public.syllabus_versions sv on sv.id = l.syllabus_version_id
 where l.id = lesson_id and l.publication_status in ('published','archived') and l.rights_status in ('original','open_licence','permission_granted') and sv.publication_status in ('published','archived'))
);
create policy "Public read lesson activities" on public.content_activities for select to anon, authenticated using (
 exists (select 1 from public.content_lessons l join public.syllabus_versions sv on sv.id = l.syllabus_version_id
 where l.id = lesson_id and l.publication_status in ('published','archived') and l.rights_status in ('original','open_licence','permission_granted') and sv.publication_status in ('published','archived'))
);
create policy "Public read activity questions" on public.content_activity_questions for select to anon, authenticated using (
 exists (select 1 from public.content_activities a join public.content_lessons l on l.id = a.lesson_id join public.syllabus_versions sv on sv.id = l.syllabus_version_id
 where a.id = activity_id and l.publication_status in ('published','archived') and l.rights_status in ('original','open_licence','permission_granted') and sv.publication_status in ('published','archived'))
);
create policy "Public read lesson source links" on public.content_lesson_sources for select to anon, authenticated using (
 exists (select 1 from public.content_lessons l join public.syllabus_versions sv on sv.id = l.syllabus_version_id
 where l.id = lesson_id and l.publication_status in ('published','archived') and l.rights_status in ('original','open_licence','permission_granted') and sv.publication_status in ('published','archived'))
);
