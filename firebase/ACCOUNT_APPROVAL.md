# Account approval transition

`account-lifecycle.mjs` is a pure, offline-testable policy module. It describes the narrow transition from `pending_review` to `active`; it is not a deployed approval service.

## Approval requirements

- The profile must already exist and be `pending_review`.
- The actor must be a different user with trusted, server-established platform reviewer authority.
- Review evidence must have been independently verified.
- Student approval requires a valid server-computed age band and an approved jurisdiction. If the reviewed jurisdiction policy requires guardian consent, that consent must also be independently verified.
- Parent and school accounts require separate verification of the account holder's authority.
- The function returns a small profile patch and a minimal audit event. A production caller must commit both atomically.

## Critical server boundary

The booleans in the `review` argument are trusted facts, not browser form fields. A future callable function must obtain reviewer authority from protected custom claims or a protected server-managed reviewer registry, fetch the target profile with Firebase Admin SDK, and verify review evidence through approved procedures. It must not trust `request.data` for reviewer status, age, jurisdiction, guardian consent, parentage, school authority, or approval decision.

The production workflow must also prevent reviewer self-enrolment, use least-privilege access to reviewer tools, protect audit records from client writes, and provide a reviewed process for appeals, restrictions, and account closure. Never expose private profiles while Firestore rules remain deny-all.

## Tests

Run:

```sh
node --test firebase/account-lifecycle.test.mjs
```

No Firebase resources are changed by these tests. This module is not connected to Authentication or Firestore and does not activate real accounts.
