# StudySpark 📚✨

**Study smarter. Grow stronger. Spark your potential.**

StudySpark is an interactive study platform for students, with SAT-style practice, quizzes, flashcards, notes, study planning and a growing global curriculum initiative.

## Explore
- [StudySpark study space](./index.html)
- [Global Curriculum Explorer](./curriculum.html)
- [Global Curriculum Engine architecture](./curriculum/README.md)
- [Starter curriculum catalogue data](./curriculum/catalog.json)
- [Global subject taxonomy](./curriculum/subject-taxonomy.json)
- [Country and education authority directory](./curriculum/authority-directory.json)
- [Authority directory JSON schema](./curriculum/authority-directory.schema.json)
- [Subject taxonomy JSON schema](./curriculum/subject-taxonomy.schema.json)
- [Curriculum import guide](./curriculum/IMPORT_GUIDE.md)
- [Empty curriculum import template](./curriculum/import-template.json)
- [Curriculum import JSON schema](./curriculum/import.schema.json)
- [Local curriculum import validator](./curriculum/validate-import.mjs)
- [Database architecture and setup notes](./database/README.md)
- [Curriculum database schema (review before applying)](./database/schema.sql)
- [Database verification queries](./database/verification.sql)
- [Firebase backend and Spark AI setup](./backend/FIREBASE_SETUP.md)
- [Account lifecycle and onboarding design](./backend/ACCOUNT_LIFECYCLE.md)
- [Spark AI Cloud Function](./functions/index.js)

## Global curriculum direction
StudySpark is being designed for learners aged **13–19**, with internal navigation bands EQ_G8–EQ_G13. These are not official cross-country grade equivalencies. Local grade/year names and qualifications remain authoritative.

The curriculum explorer is a **foundation preview**. Its sample directory entries are marked planned or research required. They are not a complete global syllabus collection and must not be presented as verified curricula.

## Firebase and Spark AI foundation
A Firebase backend scaffold and server-side Spark AI callable function are now in the repository. They are not deployed or connected to a Firebase project yet. Firestore rules deny all direct client access by default. Spark AI requires Firebase Authentication, an active server-provisioned learner profile, App Check and a server-side OpenAI API secret. See the [Firebase setup guide](./backend/FIREBASE_SETUP.md) before configuring any live services.

## Existing prototype
Open index.html in a modern browser. The current study tools are a static, browser-based prototype. Notes, cards, tasks and practice progress are stored locally in that browser and do not automatically sync across devices.

## Important project boundaries
- The static demo does not provide secure user accounts, parent links, school workspaces, remote progress sync or live cross-user chat.
- The community concept is not ready for launch. Student communities require authentication, privacy controls and active moderation.
- The global curriculum catalogue must use official, dated sources and review records before content is marked verified.
- This is an independent learning project, not an official College Board product. Practice questions and score estimates are not official SAT content or scores.
- Do not put passwords, service-role keys or private student information in this public repository.
- A dedicated StudySpark backend is required. Do not reuse the MUSICALI or Acoulys backend.

## Publish with GitHub Pages
The repository's Pages workflow publishes the repository root. After a commit, check the GitHub Actions deployment run and Pages settings to confirm publication.

## Project status
Work in progress. Features and curriculum coverage may change as development continues.

- [Syllabus version planning register](./curriculum/syllabus-version-register.json)
- [Syllabus version register schema](./curriculum/syllabus-version.schema.json)

- [Topic and learning objective catalogue](./curriculum/topic-objective-catalog.json)
- [Topic and learning objective schema](./curriculum/topic-objective.schema.json)

- [Learning content library template](./curriculum/learning-content-library.json)
- [Learning content schema](./curriculum/learning-content.schema.json)
- [Assessment Studio](./assessments.html)
- [Assessment catalogue template](./curriculum/assessment-library.json)
- [Assessment catalogue JSON schema](./curriculum/assessment-library.schema.json)
- [Assessment validator](./curriculum/validate-assessments.mjs)
- [Assessment database blueprint](./database/assessment-schema.sql)


## Assessment Engine
The [Assessment Studio](./assessments.html) is the public-facing catalogue shell. The assessment library is intentionally empty until questions can be linked to verified syllabus versions and approved learning objectives. The public JSON catalogue contains prompts and options only. Correct answers, accepted responses, explanations and marking rubrics belong in private server-side storage, never in this repository.

The [assessment JSON schema](./curriculum/assessment-library.schema.json) defines question and assessment records. Run `node curriculum/validate-assessments.mjs` to check structural references and publication gates. The validator does not certify factual correctness, fairness, accessibility or marking quality.

The additive [assessment database blueprint](./database/assessment-schema.sql) is designed to run only after `database/schema.sql` in a dedicated StudySpark Supabase project. It separates public question metadata from private answer keys, keeps learner attempts and mastery private, and restricts learner reads to their own records. Attempt creation, attempt-limit enforcement, submission, grading, feedback release and mastery updates require a trusted server workflow. Parent and teacher access is intentionally not granted until relationship, consent and classroom authorization policies are implemented. Neither SQL file has been deployed.
