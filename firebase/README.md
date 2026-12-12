# Firebase client authentication adapter

This folder contains a small, testable adapter around the Firebase Authentication
modular SDK. The browser SDK is passed in by the page so tests can use stubs and
do not need Firebase credentials or a live project.

## Included behaviour

- Email registration sends a verification email.
- Email sign-in rejects unverified email accounts and signs them out.
- Google sign-in uses the enabled Google provider.
- Password-reset email and sign-out helpers.
- Auth-state observer with unsubscribe support.
- Registration and sign-in results explicitly report onboarding as `pending`.
- The Functions source now includes an App Check-protected `provisionPendingProfile` callable that creates only a minimal `pending_review` profile after Admin SDK email-verification checks. It is not deployed.

## Deliberate limits

This adapter does **not** create a Firestore profile, assign an age band, choose
an account role, approve a guardian, verify a school, or grant access to student
data. Those actions must come from a trusted server-side onboarding workflow.
The public StudySpark site is not wired to this adapter yet. The new `registration-flow.mjs` coordinates email verification with profile submission, and `firebase-registration-client.mjs` binds that flow to an already-initialised Firebase Auth/Functions client. These modules are tested but not yet imported by the public page.

Before browser integration:
1. Add the exact production website domain to Firebase Authentication's
   authorised domains.
2. Initialise Firebase using the Web App configuration from the Firebase
   Console. The Web API key is public client configuration, not an Admin key;
   never place service-account credentials in browser code.
3. Test email verification, Google popup behaviour, password reset, and
   sign-out on the actual hosted domain.
4. Configure App Check for the real web client and deploy the callable only after an adult has reviewed billing, privacy and safeguarding requirements.
5. Complete jurisdiction-specific eligibility and guardian-consent review before granting learner access.

## Registration integration modules

- `registration-flow.mjs`: verifies the email-verification step before asking the server to provision a pending profile.
- `firebase-registration-client.mjs`: composes the Auth adapter with the `provisionPendingProfile` callable in `europe-west1`.
- `REGISTRATION_FLOW.md`: integration sequence and deployment requirements.

The callable enforces App Check. The web client must initialise App Check with the approved provider before calling it. No Firebase web configuration or App Check site key has been committed.

## Tests

Run from the repository root:

```sh
node --test firebase/auth-service.test.mjs
```
