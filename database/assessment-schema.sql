-- StudySpark Assessment Engine.
-- Apply only AFTER database/schema.sql, in a dedicated StudySpark Supabase project.
-- This file creates assessment catalogue and private learner-attempt structures.
-- It is not deployed. Do not put answer keys or learner records in the public GitHub repository.

create table if not exists public.assessment_question_bank (
 id uuid primary key default gen_random_uuid(),
 syllabus_version_id uuid not null references public.syllabus_versions(id) on delete restrict,
 question_code text unique,
 prompt text not null,
 question_type text not null check (question_type in ('single_choice','multiple_select','short_answer','numeric_response','matching','ordering','extended_response','research_task','project_task')),
 options jsonb not null default '[]'::jsonb check (jsonb_typeof(options)='array'),
 language_code text not null,
 difficulty_band text not null default 'not_set' check (difficulty_band in ('introductory','developing','proficient','advanced','not_set')),
 manual_marking boolean not null default false,
 publication_status text not null default 'draft' check (publication_status in ('draft','in_review','approved','published','archived')),
 rights_status text not null default 'review_required' check (rights_status in ('original','open_licence','permission_granted','review_required','restricted')),
 review_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (publication_status not in ('published','archived') or rights_status in ('original','open_licence','permission_granted')),
 check (question_type not in ('extended_response','research_task','project_task') or manual_marking)
);
create table if not exists public.assessment_question_objectives (
 question_id uuid not null references public.assessment_question_bank(id) on delete cascade,
 objective_id uuid not null references public.learning_objectives(id) on delete restrict,
 primary key(question_id,objective_id)
);
create table if not exists public.assessment_question_sources (
 question_id uuid not null references public.assessment_question_bank(id) on delete cascade,
 source_id uuid not null references public.curriculum_sources(id) on delete restrict,
 locator text,
 rights_note text,
 primary key(question_id,source_id)
);
-- Private grading material. No client grants or policies.
create table if not exists public.assessment_answer_keys (
 question_id uuid primary key references public.assessment_question_bank(id) on delete cascade,
 correct_option_ids text[] not null default '{}',
 accepted_answers jsonb not null default '[]'::jsonb check (jsonb_typeof(accepted_answers)='array'),
 marking_rubric jsonb,
 explanation text,
 updated_at timestamptz not null default now()
);
create table if not exists public.assessments (
 id uuid primary key default gen_random_uuid(),
 syllabus_version_id uuid not null references public.syllabus_versions(id) on delete restrict,
 title text not null,
 description text,
 assessment_type text not null check (assessment_type in ('diagnostic','practice_quiz','topic_test','revision_test','mock_exam','teacher_assigned')),
 language_code text not null,
 duration_minutes integer check (duration_minutes between 1 and 360),
 attempt_limit integer check (attempt_limit between 1 and 100),
 shuffle_questions boolean not null default false,
 publication_status text not null default 'draft' check (publication_status in ('draft','in_review','approved','published','archived')),
 rights_status text not null default 'review_required' check (rights_status in ('original','open_licence','permission_granted','review_required','restricted')),
 review_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (publication_status not in ('published','archived') or rights_status in ('original','open_licence','permission_granted'))
);
create table if not exists public.assessment_items (
 assessment_id uuid not null references public.assessments(id) on delete cascade,
 question_id uuid not null references public.assessment_question_bank(id) on delete restrict,
 sequence_number integer not null check(sequence_number>=0),
 points numeric(7,2) not null default 1 check(points>0),
 is_optional boolean not null default false,
 primary key(assessment_id,question_id),
 unique(assessment_id,sequence_number)
);
create table if not exists public.assessment_objectives (
 assessment_id uuid not null references public.assessments(id) on delete cascade,
 objective_id uuid not null references public.learning_objectives(id) on delete restrict,
 primary key(assessment_id,objective_id)
);

-- Private learner records reference Supabase Auth IDs. Parent/teacher access is intentionally
-- not granted here; it needs verified relationship, consent, school and classroom policies.
create table if not exists public.student_assessment_attempts (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references auth.users(id) on delete cascade,
 assessment_id uuid not null references public.assessments(id) on delete restrict,
 attempt_number integer not null check(attempt_number>0),
 status text not null default 'in_progress' check(status in ('in_progress','submitted','graded','abandoned')),
 started_at timestamptz not null default now(),
 submitted_at timestamptz,
 graded_at timestamptz,
 score numeric(9,2),
 maximum_score numeric(9,2),
 grading_method text check(grading_method is null or grading_method in ('automatic','teacher','mixed')),
 unique(student_id,assessment_id,attempt_number),
 check(score is null or score>=0),
 check(maximum_score is null or maximum_score>=0),
 check(score is null or maximum_score is null or score<=maximum_score)
);
create table if not exists public.student_assessment_responses (
 id uuid primary key default gen_random_uuid(),
 attempt_id uuid not null references public.student_assessment_attempts(id) on delete cascade,
 question_id uuid not null references public.assessment_question_bank(id) on delete restrict,
 response jsonb not null,
 submitted_at timestamptz not null default now(),
 awarded_points numeric(7,2),
 feedback text,
 unique(attempt_id,question_id),
 check(awarded_points is null or awarded_points>=0)
);
create table if not exists public.student_objective_mastery (
 student_id uuid not null references auth.users(id) on delete cascade,
 objective_id uuid not null references public.learning_objectives(id) on delete cascade,
 mastery_level text not null check(mastery_level in ('not_started','emerging','developing','secure','advanced','needs_review')),
 evidence_count integer not null default 0 check(evidence_count>=0),
 last_evaluated_at timestamptz,
 evaluation_method text check(evaluation_method is null or evaluation_method in ('assessment','teacher_review','combined')),
 primary key(student_id,objective_id)
);

create index if not exists assessment_questions_syllabus_idx on public.assessment_question_bank(syllabus_version_id,publication_status);
create index if not exists assessment_items_order_idx on public.assessment_items(assessment_id,sequence_number);
create index if not exists assessments_syllabus_idx on public.assessments(syllabus_version_id,publication_status);
create index if not exists attempts_student_idx on public.student_assessment_attempts(student_id,started_at desc);
create index if not exists attempts_assessment_idx on public.student_assessment_attempts(assessment_id);
create index if not exists responses_attempt_idx on public.student_assessment_responses(attempt_id);
create index if not exists mastery_student_idx on public.student_objective_mastery(student_id);

alter table public.assessment_question_bank enable row level security;
alter table public.assessment_question_objectives enable row level security;
alter table public.assessment_question_sources enable row level security;
alter table public.assessment_answer_keys enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_items enable row level security;
alter table public.assessment_objectives enable row level security;
alter table public.student_assessment_attempts enable row level security;
alter table public.student_assessment_responses enable row level security;
alter table public.student_objective_mastery enable row level security;

revoke all on table public.assessment_question_bank,public.assessment_question_objectives,public.assessment_question_sources,
 public.assessment_answer_keys,public.assessments,public.assessment_items,public.assessment_objectives,
 public.student_assessment_attempts,public.student_assessment_responses,public.student_objective_mastery
from anon,authenticated;
grant select on public.assessment_question_bank,public.assessment_question_objectives,public.assessment_question_sources,
 public.assessments,public.assessment_items,public.assessment_objectives to anon,authenticated;

create policy "Public read published assessment questions" on public.assessment_question_bank
 for select to anon,authenticated using (
  publication_status in ('published','archived') and rights_status in ('original','open_licence','permission_granted')
  and exists(select 1 from public.syllabus_versions sv where sv.id=syllabus_version_id and sv.publication_status in ('published','archived'))
 );
create policy "Public read question objective links" on public.assessment_question_objectives
 for select to anon,authenticated using (
  exists(select 1 from public.assessment_question_bank q join public.syllabus_versions sv on sv.id=q.syllabus_version_id
   where q.id=question_id and q.publication_status in ('published','archived') and q.rights_status in ('original','open_licence','permission_granted')
   and sv.publication_status in ('published','archived'))
 );
create policy "Public read question sources" on public.assessment_question_sources
 for select to anon,authenticated using (
  exists(select 1 from public.assessment_question_bank q join public.syllabus_versions sv on sv.id=q.syllabus_version_id
   where q.id=question_id and q.publication_status in ('published','archived') and q.rights_status in ('original','open_licence','permission_granted')
   and sv.publication_status in ('published','archived'))
 );
create policy "Public read published assessments" on public.assessments
 for select to anon,authenticated using (
  publication_status in ('published','archived') and rights_status in ('original','open_licence','permission_granted')
  and exists(select 1 from public.syllabus_versions sv where sv.id=syllabus_version_id and sv.publication_status in ('published','archived'))
 );
create policy "Public read assessment items" on public.assessment_items
 for select to anon,authenticated using (
  exists(select 1 from public.assessments a join public.syllabus_versions sv on sv.id=a.syllabus_version_id
   where a.id=assessment_id and a.publication_status in ('published','archived') and a.rights_status in ('original','open_licence','permission_granted')
   and sv.publication_status in ('published','archived'))
  and exists(select 1 from public.assessment_question_bank q where q.id=question_id and q.publication_status in ('published','archived')
   and q.rights_status in ('original','open_licence','permission_granted'))
 );
create policy "Public read assessment objectives" on public.assessment_objectives
 for select to anon,authenticated using (
  exists(select 1 from public.assessments a join public.syllabus_versions sv on sv.id=a.syllabus_version_id
   where a.id=assessment_id and a.publication_status in ('published','archived') and a.rights_status in ('original','open_licence','permission_granted')
   and sv.publication_status in ('published','archived'))
 );

-- Learners can create and read only their own attempts. No client UPDATE/DELETE grants:
-- submission, grading, feedback release and mastery updates belong to a trusted server workflow.
grant select on public.student_assessment_attempts to authenticated;
create policy "Students read own assessment attempts" on public.student_assessment_attempts
 for select to authenticated using ((select auth.uid())=student_id);
-- Attempt creation and attempt-limit enforcement are server-side only. No client INSERT/UPDATE/DELETE.

grant select,insert on public.student_assessment_responses to authenticated;
create policy "Students read own assessment responses" on public.student_assessment_responses
 for select to authenticated using (
  exists(select 1 from public.student_assessment_attempts a where a.id=attempt_id and a.student_id=(select auth.uid()))
 );
create policy "Students add responses to own in-progress attempts" on public.student_assessment_responses
 for insert to authenticated with check (
  awarded_points is null and feedback is null
  and exists(
   select 1 from public.student_assessment_attempts a
   join public.assessment_items i on i.assessment_id=a.assessment_id and i.question_id=student_assessment_responses.question_id
   where a.id=attempt_id and a.student_id=(select auth.uid()) and a.status='in_progress'
  )
 );
-- No client access to answer keys or mastery records.
