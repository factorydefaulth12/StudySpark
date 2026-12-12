# Trusted profile factory

**Status:** implemented as an offline-tested pure module; not connected to Firebase or deployed.

`profile-factory.mjs` builds a minimal initial profile only after its caller has
obtained a verified Firebase Authentication user and a server-computed
onboarding decision.

## Invariants

- UID comes from the verified Firebase Authentication user object, never from
  the browser's submitted form.
- Email verification is required before profile creation.
- The initial status is always `pending_review`.
- Age band comes only from the server-computed eligibility result.
- Browser-supplied role, account status, age band, guardian consent, school
  membership and moderation fields are ignored.
- Only a short display name and account-type selection are accepted from the
  submitted form.
- No full date of birth, guardian email, legal name, or identity document is
  copied into the profile.
- This factory does not prove a person's age, guardian relationship, or school
  authority. Those checks must happen separately.
- It never activates an account.

## Tests

```sh
node --test firebase/profile-factory.test.mjs
```

The module is not imported by the public website or Cloud Functions. Firestore
rules remain deny-all until the trusted end-to-end workflow and emulator tests
are ready.
