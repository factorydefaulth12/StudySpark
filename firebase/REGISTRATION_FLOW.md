# Browser registration flow

`registration-flow.mjs` coordinates the existing Firebase Authentication adapter with the trusted `provisionPendingProfile` callable.

## Sequence

1. Registration creates a Firebase Authentication identity and sends an email-verification message.
2. The user verifies their email.
3. The browser refreshes the Firebase user record. It does not rely on stale `emailVerified` state.
4. The browser calls the protected provisioning callable with only `accountType` and `displayName`.
5. The callable independently loads the user with Firebase Admin SDK, confirms email verification, creates a minimal `pending_review` profile and audit event.
6. Sign-in by itself never creates or activates an account.

The browser must not submit an age band, date of birth, guardian-consent proof, school verification, reviewer role, or account status. Those require separate trusted workflows.

## Integration requirements

- Initialise Firebase Authentication, Functions and App Check from the registered Web App configuration.
- Configure App Check with the production site's approved provider and site key before invoking the callable. The server enforces App Check.
- Set the callable region to `europe-west1`.
- The callable is source code only and is not deployed. Firebase Functions deployment requires billing-enabled infrastructure. Keep the project on Spark until an adult has reviewed cost and privacy implications.
- The public website is not yet connected to this module; no Firebase configuration or credentials are embedded here.

## Tests

```sh
node --test firebase/registration-flow.test.mjs
```
