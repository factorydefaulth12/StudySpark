# StudySpark Firestore data model

Status: design document only. This is not a deployed collection structure, migration, or permission grant.

## Project facts

- Firebase project: `studyspark-factory`
- Database: `(default)`
- Firestore edition/mode: Standard / Native
- Location selected in Console: `nam5` (United States multi-region)
- Billing: Spark
- Authentication providers enabled in Console: Email/Password and Google
- Firestore database status: active
- Scheduled backups: disabled

## Security position

Keep the deployed Firestore rules deny-all until a complete, tested authorization model is ready. Creating a collection in the console does not secure it. Do not add permissive rules such as `allow read, write: if request.auth != null`; authentication alone does not prove ownership, guardian relationship, school membership, or teacher authority.

Firebase Admin SDK code running in trusted server environments bypasses Firestore Security Rules. Every privileged server operation must therefore validate the caller, target record, role, relationship and allowed fields itself.

Do not put student records, parent contact details, private notes, answer keys, API credentials, or service-account credentials in the public GitHub repository.

## Proposed collections

### `userProfiles/{uid}` (private)

One server-provisioned profile per Firebase Authentication UID.

Suggested fields:
- `uid`: string, must equal document ID
- `accountType`: `student | parent | school_staff | school_admin`
- `accountStatus`: `pending | active | suspended | closed`
- `displayName`: string, minimal public-facing name
- `countryCode`: ISO 3166-1 alpha-2 code, optional
- `educationSystemId`, `academicLevelId`, `qualificationId`: optional references to reviewed catalogue records
- `ageBand`: `13-14 | 15-17 | 18-19`, only after the required eligibility workflow
- `createdAt`, `updatedAt`: server timestamps
- `onboardingVersion`: string

Never store a full date of birth unless a documented legal requirement makes it necessary. Do not trust a client-supplied age band, account status, role, verification flag or school identifier. A user's ability to sign in does not itself activate their StudySpark profile.

### `guardianLinks/{linkId}` (private)

- `studentUid`, `guardianUid`
- `status`: `pending | verified | revoked`
- `verificationMethod`, `verifiedAt`, `createdAt`
- `permissions`: narrowly scoped booleans for approved progress views

Only a trusted workflow can create or verify a link. A parent must never gain access by merely knowing a student's email or UID. Students must not be able to create a verified link themselves.

### `schools/{schoolId}` (private)

- `name`, `countryCode`, `status`, `createdAt`, `updatedAt`
- `createdByUid`: trusted creator reference

Keep sensitive school contact and billing data in a separate restricted record if ever needed.

### `schoolMemberships/{membershipId}` (private)

- `schoolId`, `uid`
- `role`: `school_admin | teacher | learner`
- `status`: `invited | active | suspended | ended`
- `createdAt`, `updatedAt`

Memberships and role changes are server-controlled. Never authorize a teacher from a client-provided school ID or role string.

### `classrooms/{classroomId}` (private)

- `schoolId`, `name`, `academicYear`, `status`
- `createdByUid`, `createdAt`, `updatedAt`

Use a separate membership subcollection or trusted membership records for classroom teachers and learners. Do not expose complete rosters to unrelated users.

### `learningProgress/{progressId}` (private)

- `studentUid`
- `objectiveId`, `syllabusVersionId`
- `status`: `not_started | learning | practised | mastered`
- `masteryEstimate`: bounded numeric value only when supported by a defined assessment method
- `lastActivityAt`, `updatedAt`

Progress writes should be validated by trusted operations or strict owner-only rules. Do not let a student write arbitrary mastery scores.

### `studySessions/{sessionId}` (private)

- `studentUid`, `subjectId`, optional `objectiveId`
- `startedAt`, `endedAt`, `durationSeconds`
- `activityType`, `createdAt`

Avoid storing raw chat transcripts or unnecessary personal data in session analytics.

### `assignments/{assignmentId}` (private)

- `schoolId`, `classroomId`, `createdByUid`
- `title`, `instructions`, `objectiveIds`
- `dueAt`, `status`, `createdAt`, `updatedAt`

Teacher authorization must check active school membership and classroom assignment. Learner visibility must be limited to enrolled classrooms.

### `assignmentSubmissions/{submissionId}` (private)

- `assignmentId`, `studentUid`
- `submittedAt`, `status`
- `responseRefs` or carefully scoped response data
- `feedback` only after release

Never put private answer keys or unreleased grading rubrics in a learner-readable document.

### `privateAiUsage/{uid_day}` (server-only)

- `uid`, `day`, `requestCount`, `updatedAt`

Only trusted server code can read or write this collection. A client must not be able to reset its own quota.

### `moderationReports/{reportId}` (restricted)

- `reporterUid`, `targetType`, `targetId`
- `reasonCode`, `status`, `createdAt`
- restricted reviewer fields

Keep reports visible only to authorized moderation staff and the reporter's own limited submission status where appropriate. Never expose another user's report history.

## Public curriculum catalogue

Keep reviewed curriculum catalogue data in the existing versioned JSON assets initially, or later migrate it into a dedicated read-only collection after import validation. Public records must carry:
- stable record ID
- country/authority/qualification identifiers
- syllabus version and effective dates
- verification/publication status
- source citation metadata

Only publish content after evidence review. The existing starter directories contain research placeholders and must not be presented as verified official curricula.

## Authorization matrix (design intent)

| Data | Student | Guardian | Teacher | School admin |
|---|---|---|---|---|
| Own profile | Limited own view | Own profile only | Own profile only | Own profile only |
| Student progress | Own only | Linked student, explicitly granted scope | Assigned learners only, school-authorized | School scope only, narrowly limited |
| Guardian links | Own link status | Own verified links | No access by default | No access by default |
| Classroom | Enrolled classroom | No access by default | Assigned classrooms | Own school classrooms |
| Assignment | Enrolled learners | No access by default | Assigned classrooms | Own school scope |
| AI usage counters | No access | No access | No access | No access |

This matrix is a product-design target, not active Firestore policy. Each row needs explicit rules and server-side checks before implementation.

## Required security tests before opening access

1. Unauthenticated users cannot read or write any private collection.
2. A signed-in student cannot read another student's profile, progress, sessions or submissions.
3. A student cannot set their own `accountStatus`, `accountType`, age verification or guardian verification.
4. A guardian cannot read a student record without a verified link and explicit permission.
5. A teacher cannot read learners outside their assigned active classroom.
6. A school admin cannot access records belonging to another school.
7. Clients cannot read or modify AI usage counters, answer keys, moderation case details or private staff notes.
8. Malformed, oversized, unexpected and privileged fields are rejected.
9. Revoked guardian links and ended school memberships stop granting access immediately.
10. Server functions independently validate every privileged operation because Admin SDK calls bypass Firestore Rules.

## Deployment notes

- Do not create placeholder collections manually; Firestore collections appear when a document is written.
- Do not deploy new rules based only on this design document.
- Do not connect the public website to private collections yet.
- The current Firebase project is on Spark. Cloud Functions deployment requires Blaze billing; do not upgrade without adult review and explicit approval.
- OpenAI API usage is billed separately. Do not configure a paid AI key until billing controls and adult approval are in place.

## Existing SQL files

The SQL files in this folder are earlier relational curriculum and assessment blueprints. They were originally written for PostgreSQL/Supabase and are not Firestore migrations. Do not paste them into Firebase or apply them to Acoulys/MUSICALI. This Firestore model is a separate Firebase design.
