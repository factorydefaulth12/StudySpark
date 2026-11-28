-- Read-only checks to run after schema.sql in the dedicated StudySpark project.
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
and tablename in ('countries','education_authorities','education_systems','academic_levels','awarding_bodies','qualifications','subjects','syllabus_versions','curriculum_topics','learning_objectives','curriculum_sources','curriculum_reviews','curriculum_concept_mappings')
order by tablename;

select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
and tablename in ('countries','education_authorities','education_systems','academic_levels','awarding_bodies','qualifications','subjects','syllabus_versions','curriculum_topics','learning_objectives','curriculum_sources','curriculum_reviews','curriculum_concept_mappings')
order by tablename, policyname;

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
and grantee in ('anon','authenticated')
and table_name in ('countries','education_authorities','education_systems','academic_levels','awarding_bodies','qualifications','subjects','syllabus_versions','curriculum_topics','learning_objectives','curriculum_sources','curriculum_reviews','curriculum_concept_mappings')
order by table_name, grantee, privilege_type;
