# StudySpark Account Lifecycle and Onboarding Design

**Status:** design specification; not deployed  
**Firebase project:** `studyspark-factory`  
**Related documents:** [Firestore model](../database/FIRESTORE_MODEL.md), [Firebase setup](./FIREBASE_SETUP.md)

This document defines the safe sequence for introducing Firebase Authentication and student accounts. It is intentionally a design gate, not a claim that account creation, consent collection, or profile provisioning is live.

## 1. Current implementation boundary

- Firebase Authentication has Email/Password and Google providers enabled in the Firebase Console.
- The Firestore database exists in Production mode.
- The repository's `firestore.rules` denies every direct client read and write.
- The public website is still a static browser prototype. It does not import the Firebase SDK or provide live sign-in.
- A callable `provisionPendingProfile` has been added to the Functions source, but has not been deployed or connected to the public website.
- No parent/guardian verification or school verification workflow is live.

Enabling a provider in Firebase Console does not, by itself, create a complete StudySpark account system.

## 1A. Pending profile provisioning code

The Functions source now includes `provisionPendingProfile`. It requires an authenticated request, App Check, and a Firebase Authentication user whose email is verified according to the Admin SDK. It creates a minimal `pending_review` profile and a small audit event in one Firestore transaction.

The callable accepts only the selected account type and display name. It does not accept or store a client-claimed age band, date of birth, country verification, guardian consent, school authority, role, or active status. Those checks remain separate prerequisites for approval. A repeated submission cannot overwrite an existing profile.

**Deployment is blocked for now:** the project is still on Spark, Cloud Functions deployment requires billing-enabled infrastructure, App Check has not been configured for the client, and no adult-reviewed production onboarding/privacy process is in place. Do not upgrade or deploy without explicit adult review.

## 2. Account lifecycle

Use explicit server-controlled states:

| State | Meaning | Access |
|---|---|---|
| `auth_created` | Firebase Authentication identity exists; onboarding has not been completed | No learner data or Spark AI |
| `pending_review` | Required eligibility, guardian, or organisation checks are incomplete | Only the minimum onboarding status |
| `active` | Trusted onboarding workflow has approved the account | Only the permissions assigned to its verified relationships |
| `restricted` | Account is temporarily restricted for safety or policy review | No community or AI access; limited account support |
| `closed` | Account closure has been processed | No normal product access |

The browser must never be able to set its own `accountStatus`, role, age band, guardian-verification state, school membership, or moderation status.

## 3. Identity and profile separation

Firebase Authentication is the identity provider. Firestore `userProfiles/{uid}` is the application profile, created or changed only by trusted server code.

Suggested minimum profile fields:

- `uid`: Firebase Authentication UID, matching the document ID.
- `displayName`: user-chosen display name; avoid requiring a legal name for ordinary learning.
- `accountType`: one of `student`, `parent`, or `school`, pending verification where relevant.
- `accountStatus`: server-controlled lifecycle state.
- `ageBand`: coarse eligibility band only, where legally and operationally appropriate.
- `countryCode`: optional country selection used to determine the applicable onboarding policy.
- `createdAt` and `updatedAt`: server timestamps.
- `onboardingVersion`: version of the consent and onboarding text accepted.

Do not collect a full date of birth by default. A coarse age band may still be personal data and must be protected. The final fields and retention periods require adult review and a jurisdiction-by-jurisdiction privacy assessment before launch.

## 4. Student eligibility and guardian workflow

StudySpark's product target is ages 13–19, but a single age rule cannot safely be assumed to satisfy every country's privacy and child-consent requirements.

Before enabling student registration:

1. Establish the user's country or applicable jurisdiction using a minimal, clearly explained process.
2. Determine the minimum age, parental-consent requirements, and any restrictions that apply in that jurisdiction.
3. If guardian involvement is required, create a pending guardian-link request. Do not treat an entered email address as proof of a relationship or consent.
4. Verify the guardian's control of the contact channel and obtain the required consent using a reviewed workflow.
5. Store the consent record's policy version, timestamp, scope, and verification status. Avoid storing unnecessary identity documents.
6. Activate the learner profile only after all required checks are complete.
7. Provide a withdrawal, account closure, and data-deletion process.

Do not launch a universal "under 15 needs guardian / 15+ self-sign-up" rule without checking the relevant laws and reviewing the product's actual data practices. A person's country, age, and consent requirements must not be guessed from their email, language, or IP address.

## 5. Parent and guardian links

A parent account must not gain access to a learner's records merely by entering a learner's email or UID.

A link requires:
- a server-generated, single-use, expiring invitation;
- verification of the recipient's control of the invitation channel;
- any required consent and relationship checks;
- an explicit learner/guardian linking state appropriate to the learner's age and jurisdiction;
- a narrowly scoped permission record;
- a revocation path and audit event.

A guardian view should expose only the progress information described in the product's privacy notice. It must not expose private notes, private messages, authentication details, or another learner's records by default.

## 6. School and teacher verification

A user must not be able to create a verified school or assign themselves a teacher role.

- School registration starts as `pending_review`.
- A school must be verified through an adult-reviewed process before it can create an organisation workspace.
- A teacher must be invited by an authorised school administrator.
- Membership and classroom roles are server-controlled and can be revoked.
- Teachers can access only learners and assignments within their authorised classes.
- School access must not imply access to a learner's private notes or private conversations.

## 7. Authentication experience

Once the server-side lifecycle is ready, the web client may provide:
- email/password registration and sign-in;
- Google sign-in;
- email verification status;
- password reset;
- sign-out;
- clear pending, restricted, and error states.

The client should use Firebase Authentication only for identity. It must not write privileged profile fields directly to Firestore. A successful authentication event does not mean onboarding is approved.

Before enabling Google sign-in on GitHub Pages, add the exact Pages origin to Firebase Authentication's authorised domains. Do not enable production enforcement or expose account registration until the complete flow has been tested.

## 8. Security invariants

These are release blockers, not optional enhancements:

1. Keep Firestore deny-all rules until collection-specific rules and emulator tests are ready.
2. Never trust client-supplied role, age band, account status, guardian consent, school membership, or ownership claims.
3. Every privileged callable function must require authentication and validate its input.
4. Every server function using Firebase Admin SDK must perform its own authorisation checks because Admin SDK operations bypass Firestore Security Rules.
5. Require App Check for production callable functions after the client integration is correctly configured and tested.
6. Apply rate limits to account creation, invitations, AI use, and other abuse-sensitive actions.
7. Do not put service-account credentials, API secrets, private student data, or answer keys in the public repository.
8. Keep audit records for privileged changes without logging message contents or unnecessary personal data.
9. Test cross-user access attempts, revoked links, disabled accounts, and unauthorised role changes before launch.

## 9. Required tests before account launch

- A newly authenticated user has no application permissions until a trusted profile is provisioned.
- A client cannot create or modify a privileged profile field.
- A student cannot read another student's profile, progress, notes, or submissions.
- A parent cannot read a learner record without a verified, active link.
- A teacher cannot read learners outside authorised classrooms.
- A school administrator cannot grant themselves platform-wide administrator privileges.
- A revoked guardian link immediately stops granting access.
- Restricted and closed accounts cannot call Spark AI or community functions.
- Missing, malformed, expired, or replayed invitation tokens are rejected.
- Unverified email and failed App Check states are handled without leaking private records.

## 10. Deployment and cost boundary

The current Firebase project is on the Spark (no-cost) plan. Do not upgrade the project, attach billing, or deploy billable Cloud Functions without an adult's review and explicit approval. Firebase Functions deployment requires a billing-enabled plan, and the OpenAI API has separate usage costs. The current `sparkChat` function is a scaffold only.

Until those approvals and tests exist, the public site should continue to describe accounts, remote sync, parent dashboards, school workspaces, and Spark AI as not yet available.
